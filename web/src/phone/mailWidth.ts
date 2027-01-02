const KNOWN = new Map<string, number>()

/**
 * How wide a mail made for a computer really is, found before it is shown. It used to be found once the mail was on the screen, and
 * an iPhone drew only the left part of it until its page had stopped moving (his recording, 2027-01-02). Laid out once out of sight,
 * without its pictures; the frame still corrects it when a picture turns out wider.
 */
export function mailWidth(html: string, css: string, width: number): number {
  if (!html || html.length > 400_000) return width
  const key = `${width}|${css.length}|${html}`
  const had = KNOWN.get(key)
  if (had) return had
  const host = document.createElement('div')
  host.inert = true
  host.style.cssText = `position:fixed;top:0;left:0;width:${width}px;height:0;overflow:hidden;visibility:hidden;contain:strict`
  const box = host.attachShadow({ mode: 'closed' })
  const t = document.createElement('template')
  t.innerHTML = `<style>${css.replace(/url\([^)]*\)/gi, 'none')}</style><div id="pm-mail">${html}</div>`
  for (const e of t.content.querySelectorAll('[src], [srcset], [background]')) for (const a of ['src', 'srcset', 'background']) e.removeAttribute(a)
  for (const e of t.content.querySelectorAll<HTMLElement>('[style*="url("]')) e.setAttribute('style', (e.getAttribute('style') ?? '').replace(/url\([^)]*\)/gi, 'none'))
  box.append(t.content)
  document.body.append(host)
  const wide = Math.max(width, box.getElementById('pm-mail')?.scrollWidth ?? 0)
  host.remove()
  KNOWN.set(key, wide)
  if (KNOWN.size > 24) KNOWN.delete(KNOWN.keys().next().value as string)
  return wide
}
