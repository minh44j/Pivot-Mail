/**
 * The font new mail is written and sent in (Minhaj 2026-12-01: "keep it Calibri 11, but people should be able to change it
 * in settings"). Before this, mail went out with no font at all, so each client showed it in its own default (Arial in Gmail,
 * Aptos or Calibri in Outlook) and the same mail looked different from one reader to the next.
 */
export const FONTS = ['Calibri', 'Arial', 'Segoe UI', 'Helvetica', 'Verdana', 'Tahoma', 'Georgia', 'Times New Roman', 'Courier New'] as const
export const SIZES = ['9', '10', '10.5', '11', '12', '14', '16'] as const
export const DEFAULT_FONT = 'Calibri'
export const DEFAULT_SIZE = '11'

export interface ComposeFont {
  family: string
  /** points, as Outlook and Word count them */
  size: string
}

export const isFont = (v: string): boolean => (FONTS as readonly string[]).includes(v)
export const isSize = (v: string): boolean => (SIZES as readonly string[]).includes(v)

/** The font with stand-ins for computers that lack it (Calibri is missing on a Mac without Office: Carlito, then Arial). */
export function fontStack(family: string): string {
  const stand: Record<string, string> = {
    Calibri: "Calibri, Carlito, Arial, Helvetica, sans-serif",
    Arial: 'Arial, Helvetica, sans-serif',
    'Segoe UI': "'Segoe UI', Arial, Helvetica, sans-serif",
    Helvetica: 'Helvetica, Arial, sans-serif',
    Verdana: 'Verdana, Geneva, sans-serif',
    Tahoma: 'Tahoma, Verdana, sans-serif',
    Georgia: "Georgia, 'Times New Roman', serif",
    'Times New Roman': "'Times New Roman', Times, serif",
    'Courier New': "'Courier New', Courier, monospace",
  }
  return stand[family] ?? stand.Calibri!
}

/** The CSS for the mail as sent (and for the writing area, so it looks the same while writing). */
export const fontCss = (f: ComposeFont): string => `font-family: ${fontStack(f.family)}; font-size: ${f.size}pt`

/** Wraps what was written in the chosen font. The signature and the quoted mail keep any font of their own. */
export const withFont = (bodyHtml: string, f: ComposeFont): string => `<div style="${fontCss(f).replace(/"/g, "'")}">${bodyHtml}</div>`
