export const ARABIC_FONT = 'Noto Kufi Arabic'

/** Puts the Arabic font in front of every font a style names. It holds Arabic letters only, so nothing else in the mail changes. */
export function arabicFirstCss(css: string): string {
  return css
    .replace(/(font-family\s*:\s*)(?!inherit|initial|unset)/gi, `$1${ARABIC_FONT},`)
    // The short form: font: bold 12pt/1.5 Calibri
    .replace(/([;{\s]|^)(font\s*:[^;{}"]*?\d(?:px|pt|em|rem|%)(?:\s*\/\s*[\d.]+[a-z%]*)?\s+)(?=[^;{}\s])/gi, `$1$2${ARABIC_FONT},`)
}

/** The same for a mail's own words: only inside its style and face attributes, never in its text. Shown only; what is sent is untouched. */
export function arabicFirst(html: string): string {
  if (!/[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufefc]|&#(?:1[5-7]\d\d|x0?6[0-9a-f]{2});/i.test(html)) return html
  return html.replace(/<[a-z][^>]*>/gi, (tag) =>
    tag.replace(/(\sstyle\s*=\s*)("[^"]*"|'[^']*')/i, (_a, k: string, v: string) => k + (v[0] ?? '') + arabicFirstCss(v.slice(1, -1)) + (v[0] ?? '')).replace(/(\sface\s*=\s*["'])/i, `$1${ARABIC_FONT}, `),
  )
}

/**
 * Takes the font out of a mail's own words again: they are sent with the fonts they were written in. (Copying from the page can bring it along,
 * and Outlook shows Times New Roman when the first font named is one the reader does not have.)
 */
export function arabicFontOff(html: string): string {
  if (!html.includes(ARABIC_FONT)) return html
  return html.replace(/<[a-z][^>]*>/gi, (tag) => tag.replace(/(&quot;|["'])Noto Kufi Arabic\1\s*,\s*|Noto Kufi Arabic\s*,\s*/g, ''))
}
