/**
 * Pivot Mail's own translator, Arabic and English (Minhaj 2026-12-22: "it doesn't translate now": the desktop app has no translator
 * built in, Chrome alone has). The open one of Firefox, on the reader's computer: nothing of the mail leaves it. The language files
 * (about 25 MB for one direction) are fetched the first time only. Files and licences: public/translate/v1/README.md.
 */
const HOME = 'translate/v1/'
const STORE = 'pm-translate-v1' // also named in public/sw.js, which clears every other store
const REST_MS = 120_000

export const canTranslate = (from: string, to: string): boolean => (from === 'ar' && to === 'en') || (from === 'en' && to === 'ar')

/** Lines that belong together again (plain mail is often cut at 76 letters), as one piece each; empty lines stay. */
export function pieces(text: string): string[] {
  const out: string[] = []
  let open = false
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.trim()
    if (open && line && !/^([-*•>]|\d+[.)])\s/.test(line)) out[out.length - 1] += ` ${line}`
    else out.push(line)
    open = line.length >= 60 && !/[.!?:؟،]$/.test(line)
  }
  return out
}

type Call = (name: string, ...args: unknown[]) => Promise<unknown>
let engine: { call: Call; loaded: Set<string>; stop: () => void } | null = null
let rest = 0

function start(): NonNullable<typeof engine> {
  const w = new Worker(new URL(`${HOME}translator-worker.js`, document.baseURI))
  const waiting = new Map<number, [(v: unknown) => void, (e: Error) => void]>()
  let n = 0
  const stop = () => {
    w.terminate()
    if (engine?.stop === stop) engine = null
    for (const [, no] of waiting.values()) no(new Error('translator stopped'))
    waiting.clear()
  }
  w.onmessage = ({ data }: MessageEvent<{ id: number; result?: unknown; error?: { message?: string } }>) => {
    const p = waiting.get(data.id)
    waiting.delete(data.id)
    if (data.error) p?.[1](new Error(data.error.message ?? 'translator'))
    else p?.[0](data.result)
  }
  w.onerror = stop
  const call: Call = (name, ...args) =>
    new Promise((yes, no) => {
      waiting.set(++n, [yes, no])
      w.postMessage({ id: n, name, args })
    })
  return { call, loaded: new Set(), stop }
}

/** One language file, from this computer's store or (the first time) from Pivot Mail's own site. */
async function file(path: string, onBytes: (n: number) => void): Promise<ArrayBuffer> {
  const url = new URL(HOME + path, document.baseURI).href
  const store = await caches.open(STORE).catch(() => null)
  let packed = await (await store?.match(url))?.arrayBuffer()
  if (!packed) {
    const res = await fetch(url)
    if (!res.ok || !res.body) throw new Error(`language file ${res.status}`)
    const parts: Uint8Array<ArrayBuffer>[] = []
    const reader = res.body.getReader()
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      parts.push(r.value)
      onBytes(r.value.length)
    }
    const blob = new Blob(parts)
    packed = await blob.arrayBuffer()
    const head = new Uint8Array(packed, 0, 2)
    if (head[0] !== 0x1f || head[1] !== 0x8b) throw new Error('not a language file')
    void store?.put(url, new Response(blob)).catch(() => undefined) // no room: fetched again next time
  }
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

let line: Promise<unknown> = Promise.resolve()

/** Translates; one mail at a time. `onProgress` gets the megabytes fetched while the language files come in. Throws when it cannot. */
export function translateOwn(text: string, from: string, to: string, onProgress: (mb: number) => void): Promise<string> {
  const job = line.then(async () => {
    window.clearTimeout(rest)
    try {
      if (!engine) {
        engine = start()
        await engine.call('initialize', { cacheSize: 0 })
      }
      const e = engine
      const pair = `${from}-${to}`
      if (!e.loaded.has(pair)) {
        let bytes = 0
        const more = (n: number) => onProgress((bytes += n) / 1e6)
        const [model, shortlist, vocab] = await Promise.all(['model', 'lex', 'vocab'].map((f) => file(`${pair}/${f}.bin`, more)))
        await e.call('loadTranslationModel', { from, to }, { model, shortlist, vocabs: [vocab], qualityModel: null })
        e.loaded.add(pair)
      }
      const all = pieces(text)
      const out = [...all]
      const work = all.map((t, i) => ({ t, i })).filter((x) => /\p{L}/u.test(x.t))
      for (let i = 0; i < work.length; i += 8) {
        const part = work.slice(i, i + 8)
        const r = (await e.call('translate', { models: [{ from, to }], texts: part.map((x) => ({ text: x.t, html: false })) })) as { target: { text: string } }[]
        part.forEach((x, k) => (out[x.i] = r[k]?.target.text ?? x.t))
      }
      return out.join('\n')
    } catch (err) {
      engine?.stop()
      throw err
    } finally {
      rest = window.setTimeout(() => engine?.stop(), REST_MS) // its memory is given back when nobody translates
    }
  })
  line = job.catch(() => undefined)
  return job
}
