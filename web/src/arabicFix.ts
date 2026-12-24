/**
 * Arabic that shows as "ط§ظ„..." (Minhaj 2026-12-03: an Arabic mail whose body was garbled while its subject was fine).
 *
 * Arabic letters are two bytes in UTF-8 (ا is D8 A7). Read with the old Arabic Windows table (windows-1256) the same two bytes show
 * as ط§. It happens when a mail is labelled windows-1256 but carries UTF-8 (the reader now sees that and reads it as UTF-8: mime.ts).
 * This repairs text that was already read the wrong way and is sitting in this computer's copy of the mailbox: every character is
 * turned back into its windows-1256 byte, and only if those bytes are valid UTF-8 containing Arabic is the text replaced. Real Arabic
 * text is never valid UTF-8 when treated that way, so it is left alone.
 */
let reverse: Map<string, number> | null = null
function table(): Map<string, number> {
  if (reverse) return reverse
  const m = new Map<string, number>()
  try {
    const dec = new TextDecoder('windows-1256')
    for (let b = 0; b < 256; b++) m.set(b < 0x80 ? String.fromCharCode(b) : dec.decode(new Uint8Array([b])), b)
  } catch {
    /* this system has no windows-1256 table: nothing can be repaired */
  }
  reverse = m
  return m
}
const strict = new TextDecoder('utf-8', { fatal: true })
const ARABIC = /[؀-ۿ]/

/** Cheap check, used while deciding what to repair: text with the typical two-character pairs, ط followed by a symbol, ظ followed by one. */
export function looksArabicGarbled(text: string): boolean {
  const s = text.length > 4000 ? text.slice(0, 4000) : text
  return (s.match(/[طظ][§©ª«¬®¯°±²³´µ¶·¸¹º»¼½¾¿„…†‡ˆ‰‹›‚ƒ“”•–—™ٰ]/g)?.length ?? 0) >= 3
}

/**
 * A Chinese, Japanese or Korean mail read twice (mime.ts, 2026-12-24): the marks 、。，’– of its text show as 銆, 锛 or 鈥 with another sign.
 * Letters were lost, so it cannot be repaired here: the copy on this computer is read again from Gmail.
 */
export function looksTwiceRead(text: string): boolean {
  return ((text.length > 20_000 ? text.slice(0, 20_000) : text).match(/[銆锛鈥][^\s\x20-\x7e]/g)?.length ?? 0) >= 2
}

/** Repairs garbled Arabic in text (not HTML). `fixed` counts the repaired runs. */
export function fixArabicGarbled(text: string): { text: string; fixed: number } {
  const t = table()
  if (t.size === 0 || !looksArabicGarbled(text)) return { text, fixed: 0 }
  let fixed = 0
  let out = ''
  let run: number[] = []
  let runText = ''
  const flush = () => {
    if (run.length > 0) {
      let replaced = runText
      if (run.some((b) => b >= 0x80)) {
        try {
          const s = strict.decode(new Uint8Array(run))
          if (ARABIC.test(s)) {
            replaced = s
            fixed++
          }
        } catch {
          /* not UTF-8: it was ordinary text */
        }
      }
      out += replaced
    }
    run = []
    runText = ''
  }
  for (const ch of text) {
    const b = t.get(ch)
    if (b === undefined) {
      flush()
      out += ch
    } else {
      run.push(b)
      runText += ch
    }
  }
  flush()
  return { text: out, fixed }
}

/** The same over HTML: the text between tags only. */
export function fixArabicGarbledHtml(html: string): { html: string; fixed: number } {
  if (!looksArabicGarbled(html)) return { html, fixed: 0 }
  let fixed = 0
  const parts = html.split(/(<[^>]*>)/)
  for (let i = 0; i < parts.length; i += 2) {
    const r = fixArabicGarbled(parts[i] ?? '')
    if (r.fixed > 0) {
      parts[i] = r.text
      fixed += r.fixed
    }
  }
  return { html: fixed > 0 ? parts.join('') : html, fixed }
}
