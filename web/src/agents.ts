import { api } from './cases'
import { platform } from './platform'

/**
 * Our agents, read live from Pivot OS at every look (Enquiries, Agents is the only place they are kept): for the "Agents" button while a
 * mail is written (Minhaj, 2026-12-30). Nothing of the list is kept here, not on the device and not on our server.
 */
export interface Country {
  code: string
  name: string
  agents: number
}
export type Mode = 'SEA' | 'AIR' | 'LAND'
export const MODES: { id: Mode; name: string; icon: 'ship' | 'plane' | 'truck' }[] = [
  { id: 'SEA', name: 'Sea', icon: 'ship' },
  { id: 'AIR', name: 'Air', icon: 'plane' },
  { id: 'LAND', name: 'Land', icon: 'truck' },
]
export interface Agent {
  name: string
  rating: string | null
  mails: { address: string; modes: Mode[] }[]
}
export type Answer<T> = { ok: true; data: T } | { ok: false; message: string }

const WORDS: Record<string, string> = { not_linked: 'The Pivot OS link is not switched on.', session: 'Please sign in again.', forbidden: 'Agents are for Pivot Shipping only.' }
const why = (e: string) => WORDS[e] ?? 'Pivot OS could not be reached. Try again in a moment.'

export async function fetchCountries(): Promise<Answer<Country[]>> {
  const r = await api<{ countries: Country[] }>('GET', undefined, '?agents=all')
  return r.ok ? { ok: true, data: r.data.countries } : { ok: false, message: why(r.error) }
}
export async function fetchAgents(code: string): Promise<Answer<Agent[]>> {
  const r = await api<{ agents: Agent[] }>('GET', undefined, `?agents=${code}`)
  return r.ok ? { ok: true, data: r.data.agents } : { ok: false, message: why(r.error) }
}

export const covers = (a: Agent, m: Mode): boolean => a.mails.some((x) => x.modes.includes(m))
/** The e-mail a click takes: for one mode the address kept for that mode alone, then one that covers it; else the first (Pivot OS puts the primary one first). */
export function mainMail(a: Agent, m: Mode | null): Agent['mails'][number] {
  const first = a.mails[0] as Agent['mails'][number]
  if (!m) return first
  return a.mails.find((x) => x.modes.length === 1 && x.modes[0] === m) ?? a.mails.find((x) => x.modes.includes(m)) ?? first
}

// ---- finding a country: without accents, and by the names people use
const ALSO: Record<string, string> = { TR: 'turkey', AE: 'uae emirates dubai', US: 'usa america', GB: 'uk england britain', SA: 'ksa', KR: 'korea', CZ: 'czech republic', NL: 'holland', CI: 'ivory coast' }
const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function findCountries(list: Country[], q: string): Country[] {
  const words = plain(q).trim().split(/\s+/).filter(Boolean)
  return words.length === 0 ? list : list.filter((c) => {
    const names = `${plain(c.name)} ${ALSO[c.code] ?? ''} ${c.code.toLowerCase()}`.split(/[\s,()-]+/)
    return words.every((w) => names.some((n) => n.startsWith(w)))
  })
}

/** The countries used last (their codes only), newest first. */
const KEY = 'pm.agents.recent'
export function recentCountries(): string[] {
  try {
    const v: unknown = JSON.parse(platform.storage.get(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[A-Z]{2}$/.test(x)).slice(0, 4) : []
  } catch {
    return []
  }
}
export const usedCountry = (code: string): void => void platform.storage.set(KEY, JSON.stringify([code, ...recentCountries().filter((c) => c !== code)].slice(0, 4)))

// ---- flags: one picture (public/flags.webp), 16 in a row, in this order
const FLAGS = 'adaeafagaialamaoaqarasatauawaxazbabbbdbebfbgbhbibjblbmbnbobqbrbsbtbwbybzcacccdcfcgchcickclcmcncocrcucvcwcxcyczdedjdkdmdodzeceeegeheresetfifjfkfmfofrgagbgdgegfggghgiglgmgngpgqgrgsgtgugwgyhkhmhnhrhthuidieiliminioiqirisitjejmjojpkekgkhkikmknkpkrkwkykzlalblclilklrlsltlulvlymamcmdmemfmgmhmkmlmmmnmompmqmrmsmtmumvmwmxmymznancnenfngninlnonpnrnunzompapepfpgphpkplpmpnprpsptpwpyqarerorsrurwsasbscsdsesgshsisjskslsmsnsosrssstsvsxsysztctdtftgthtjtktltmtntotrtttvtwtzuaugumusuyuzvavcvevgvivnvuwfwsyeytzazmzw'
export const FLAG_ROWS = 16
export function flagAt(code: string): { col: number; row: number } | null {
  for (let i = 0; i < FLAGS.length; i += 2) if (FLAGS.slice(i, i + 2) === code.toLowerCase()) return { col: (i / 2) % 16, row: Math.floor(i / 32) }
  return null
}

// ---- the preview: made-up agents
const SAMPLE: [string, string, number][] = [['CN', 'China', 14], ['TR', 'Türkiye', 6], ['IN', 'India', 9], ['AE', 'United Arab Emirates', 7], ['DE', 'Germany', 5], ['IT', 'Italy', 4], ['GB', 'United Kingdom', 3], ['US', 'United States', 8], ['BH', 'Bahrain', 1]]
export const sampleCountries = (): Country[] => SAMPLE.map(([code, name, agents]) => ({ code, name, agents })).sort((a, b) => a.name.localeCompare(b.name))
export function sampleAgents(code: string): Agent[] {
  const k = SAMPLE.findIndex((s) => s[0] === code)
  const A = ['Harbour Gate', 'Blue Crane', 'Northwind', 'Silver Tide', 'Eastbridge', 'Lantern', 'Open Quay', 'Red Maple', 'Clearwater', 'Falcon Pass', 'Long River', 'Summit']
  const B = ['Logistics', 'Freight', 'Cargo', 'Forwarding', 'Shipping']
  const all: Mode[] = ['SEA', 'AIR', 'LAND']
  const n = SAMPLE[k]?.[2] ?? 0
  return Array.from({ length: n }, (_, i) => {
    const a = A[(i + k * 3) % 12] as string, b = B[(i * 2 + k + Math.floor(i / 12)) % 5] as string
    const at = `@${(a + b).toLowerCase().replace(/ /g, '')}.example`
    const modes: Mode[] = i % 6 === 4 ? ['SEA', 'AIR'] : i % 7 === 5 ? ['AIR', 'LAND'] : all
    const more: Agent['mails'] = i % 5 === 3 ? [{ address: `sea.rates${at}`, modes: ['SEA'] }, { address: `air.rates${at}`, modes: ['AIR'] }] : []
    return { name: i === 6 ? `${a} International Freight Forwarding Company Ltd` : `${a} ${b}`, rating: i < Math.ceil(n / 3) ? 'PREFERRED' : i === n - 1 && n > 5 ? 'NOT_PREFERRED' : null, mails: [{ address: `pricing${at}`, modes }, ...more] }
  })
}
