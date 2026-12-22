import file from '@fontsource-variable/noto-kufi-arabic/files/noto-kufi-arabic-arabic-wght-normal.woff2?url'
import { ARABIC_FONT } from './arabicFirst'

/**
 * Noto Kufi Arabic (open licence), the Arabic letters of Pivot Mail as of Pivot OS (Minhaj 2026-12-22: "a good font for Arabic").
 * It answers only for Arabic letters, so other text keeps its own font, and it is fetched only when Arabic is on screen.
 */
const url = typeof location === 'undefined' ? file : new URL(file, location.href).href
export const ARABIC_FACE = `@font-face{font-family:'${ARABIC_FONT}';font-weight:100 900;font-display:swap;src:url(${url}) format('woff2');size-adjust:96%;ascent-override:108%;descent-override:46%;unicode-range:U+0600-06FF,U+0750-077F,U+0870-08FF,U+FB50-FDFF,U+FE70-FEFC}`

export function installArabicFont(): void {
  const s = document.createElement('style')
  s.textContent = ARABIC_FACE
  document.head.append(s)
}
