/** The themes a person can choose from. Their colours are in themes.css; public/theme.js puts the chosen one on the page before it is drawn. */
export type Look = 'night' | 'graphite' | 'pearl' | 'emerald'
export type Shade = 'light' | 'dark'

/** Every theme has light and dark mail. `own`: this theme remembers its own choice and starts as this one (Night and Emerald share one, `pm.theme`).
    `ground`: the colour behind everything (--night in themes.css; the clock's strip on a phone), `groundDark` when it is another one with dark mail. */
export const LOOKS: { id: Look; name: string; note: string; ground: string; groundDark?: string; own?: Shade }[] = [
  { id: 'pearl', name: 'Pearl', note: 'Soft and pale', ground: '#e4e9f0', groundDark: '#222a37', own: 'light' },
  { id: 'night', name: 'Night', note: 'Deep blue', ground: '#0b0c24' },
  { id: 'graphite', name: 'Graphite', note: 'Black and silver', ground: '#0d0e10', own: 'dark' },
  { id: 'emerald', name: 'Emerald', note: 'Deep green', ground: '#04201c' },
]
export const isLook = (v: unknown): v is Look => LOOKS.some((l) => l.id === v)
export const isShade = (v: unknown): v is Shade => v === 'light' || v === 'dark'
/** What everyone has until they choose: Pearl, light (Minhaj, 2026-12-28; Night before). Someone who had switched Night to dark mail keeps that. */
export const firstLook = (kept: string | null): Look => (kept === 'dark' ? 'night' : 'pearl')
export const lookOf = (id: Look) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]
export const groundOf = (id: Look, shade: Shade): string => (shade === 'dark' && lookOf(id).groundDark) || lookOf(id).ground

/** Puts a theme on the page. Before anybody is signed in (`out`) the pages are plain white. */
export function applyLook(look: Look, shade: Shade, out: boolean): void {
  const root = document.documentElement
  root.dataset.theme = shade
  root.dataset.look = look
  root.toggleAttribute('data-out', out)
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = out ? '#ffffff' : groundOf(look, shade)
}
