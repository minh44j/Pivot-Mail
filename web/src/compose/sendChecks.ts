import { saysAttached, writtenText } from './attachReminder'

export type SendProblem = { kind: 'attachment' | 'subject' | 'blank'; text: string }

/**
 * Template blanks still in the text the person wrote: "[amount]", "[number / names as per passport]", "{{client}}".
 * A reference in brackets ("[PS2690001]"), a footnote ("[1]") or "[image: logo]" is not a blank.
 */
export function blanksIn(text: string): string[] {
  const found = (text.match(/\[[A-Za-z][^\][:@\n]{1,70}\]|\{\{\w+\}\}/g) ?? []).filter((b) => b.startsWith('{') || /[a-z]{2}/.test(b))
  return [...new Set(found)]
}

/** What the person may have missed. None of it stops a send: "Send anyway" is always there. */
export function sendProblems(d: { subject: string; body: string; files: number }): SendProblem[] {
  const out: SendProblem[] = []
  if (!d.subject.trim()) out.push({ kind: 'subject', text: 'The subject is empty.' })
  if (d.files === 0 && saysAttached(d.subject, d.body)) out.push({ kind: 'attachment', text: 'The mail mentions an attachment, but nothing is attached.' })
  const blanks = blanksIn(`${d.subject}\n${writtenText(d.body)}`)
  if (blanks.length > 0) out.push({ kind: 'blank', text: `Not filled in: ${blanks.slice(0, 4).join(', ')}${blanks.length > 4 ? ` and ${blanks.length - 4} more` : ''}` })
  return out
}
