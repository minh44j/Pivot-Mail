/** The themes a person can choose from. Their colours are in themes.css; public/theme.js puts the chosen one on the page before it is drawn. */
export type Look = 'night' | 'graphite' | 'pearl' | 'emerald'
export type Shade = 'light' | 'dark'

/** `shade`: the mail itself is always light or always dark in this theme. `ground`: the colour behind everything (--night in themes.css; the clock's strip on a phone). */
export const LOOKS: { id: Look; name: string; note: string; ground: string; shade?: Shade }[] = [
  { id: 'night', name: 'Night', note: 'Deep blue', ground: '#0b0c24' },
  { id: 'graphite', name: 'Graphite', note: 'Dark, silver light', ground: '#0d0e10', shade: 'dark' },
  { id: 'pearl', name: 'Pearl', note: 'Light all over', ground: '#e4e9f0', shade: 'light' },
  { id: 'emerald', name: 'Emerald', note: 'Deep green', ground: '#04201c' },
]
export const isLook = (v: unknown): v is Look => LOOKS.some((l) => l.id === v)
export const lookOf = (id: Look) => LOOKS.find((l) => l.id === id) ?? LOOKS[0]

/** Puts a theme on the page. Before anybody is signed in the page is always Night, as the homepage and the sign-in page are drawn on it. */
export function applyLook(look: Look, shade: Shade): void {
  const root = document.documentElement
  root.dataset.theme = shade
  root.dataset.look = look
  for (const m of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) m.content = lookOf(look).ground
}
