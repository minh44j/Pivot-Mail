/**
 * Sender logos (Minhaj 2026-12-02, as in Spark): a mail from flynas shows flynas's logo as its avatar.
 *
 * Which part of an address is looked up is decided here, on this computer: only the company's own domain ("flynas.com") ever
 * leaves it, through Pivot's own server (api/logo.ts), never the address, the name or anything of the mail. Free mail
 * (Gmail, Outlook...) and Pivot's own domains get no logo: those are people, so they keep their initials.
 */

/** Pivot's own companies: colleagues are people, so they keep initials too. More are added from the connected mailboxes. */
const OWN = new Set(['pivotscl.com', 'pivottmc.com'])
export function setOwnDomains(emails: string[]): void {
  for (const e of emails) {
    const d = registrableDomain(e.slice(e.lastIndexOf('@') + 1))
    if (d) OWN.add(d)
  }
}

/** Mailbox providers: the domain says nothing about who the person is. */
const FREE = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com',
  'proton.me', 'protonmail.com', 'pm.me', 'mail.com', 'zoho.com', 'zohomail.com', 'qq.com', '163.com', '126.com', 'sina.com', 'foxmail.com',
  'mail.ru', 'rambler.ru', 'bk.ru', 'inbox.ru', 'list.ru', 'web.de', 't-online.de', 'orange.fr', 'free.fr', 'libero.it', 'naver.com', 'daum.net',
])
/** Providers that come with many country endings (yahoo.co.uk, hotmail.fr, gmx.de...). */
const FREE_BRAND = /^(yahoo|hotmail|outlook|live|gmx|yandex|ymail|rocketmail)\./

/** "co.uk", "com.sa", "com.cn"...: a short word before a two-letter country ending belongs to the registered name. */
const SECOND_LEVEL = new Set(['co', 'com', 'org', 'net', 'gov', 'edu', 'ac', 'or', 'ne', 'go', 'mil', 'sch'])

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/

/** "support.flynas.com" → "flynas.com"; "x.oceanhope.com.cn" → "oceanhope.com.cn"; null for anything that is not a real name. */
export function registrableDomain(host: string): string | null {
  const h = host.trim().toLowerCase().replace(/\.$/, '')
  if (h.length < 4 || h.length > 253) return null
  const labels = h.split('.')
  if (labels.length < 2 || !labels.every((l) => LABEL.test(l))) return null
  const tld = labels[labels.length - 1] ?? ''
  if (!/^[a-z]{2,24}$/.test(tld)) return null // also refuses addresses such as 10.0.0.1
  const cc = tld.length === 2 && labels.length >= 3 && SECOND_LEVEL.has(labels[labels.length - 2] ?? '')
  return labels.slice(cc ? -3 : -2).join('.')
}

/** The domain whose logo stands for this address, or null: the avatar then shows initials. */
export function logoDomain(email: string): string | null {
  const at = email.lastIndexOf('@')
  if (at < 1) return null
  const d = registrableDomain(email.slice(at + 1))
  if (!d || OWN.has(d) || FREE.has(d) || FREE_BRAND.test(d)) return null
  return d
}

/** A soft, steady colour for initials: the same person always gets the same one. */
export function hueOf(key: string): number {
  let h = 0
  for (const ch of key.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

// Logos that loaded or did not during this visit: a row scrolled back into view shows its logo at once, and a domain with no
// logo is not asked for again (the server also remembers a miss for a day).
const loaded = new Set<string>()
const missed = new Set<string>()
export const logoState = {
  ok: (d: string): boolean => loaded.has(d),
  miss: (d: string): boolean => missed.has(d),
  markOk: (d: string): void => void loaded.add(d),
  markMiss: (d: string): void => void missed.add(d),
}
// v: bump to drop every remembered answer (a "no logo" is kept by the browser and the server cache for a while). 2 = the first
// release asked Google in a form that found nothing on the live site, 3 = the first fix; wrong answers must not outlive a fix.
export const logoUrl = (d: string): string => `/api/logo?d=${encodeURIComponent(d)}&v=4`
