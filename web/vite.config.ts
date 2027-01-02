import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import type { Helpers, Root, Rule } from 'postcss'
import { defineConfig } from 'vite'

/**
 * A finger leaves "the mouse is over it" behind: after a tap the grey ground stays until something else is touched (Minhaj, 2026-12-24).
 * So on a phone (no mouse, narrow) no :hover rule counts at all; everywhere else they work as written.
 */
const noStickyHover = {
  postcssPlugin: 'no-sticky-hover',
  OnceExit(root: Root, { AtRule }: Helpers) {
    const found: Rule[] = []
    root.walkRules(/:hover/, (r) => void found.push(r))
    for (const r of found) {
      const over = r.selectors.filter((x) => x.includes(':hover'))
      const rest = r.selectors.filter((x) => !x.includes(':hover'))
      const box = new AtRule({ name: 'media', params: '(hover: hover), (min-width: 900px)' })
      if (rest.length) r.before(r.clone({ selectors: rest }))
      r.replaceWith(box)
      box.append(r.clone({ selectors: over }))
    }
  },
}

/** The style sheet and the program stand after the first picture (index.html), so that picture is drawn without waiting for them. */
const firstPicture = {
  name: 'first-picture',
  transformIndexHtml: {
    order: 'post' as const,
    handler(html: string, ctx: { filename: string }) {
      if (!ctx.filename.endsWith('index.html')) return html
      const late: string[] = []
      const rest = html.replace(/[ \t]*<(?:link rel="stylesheet"[^>]*>|script type="module"[^>]*><\/script>)\n?/g, (t) => (late.push(t.trim()), ''))
      // (the style sheet first: the program waits for it)
      late.sort((a, b) => Number(a.startsWith('<script')) - Number(b.startsWith('<script')))
      return rest.replace('</body>', `  ${late.join('\n    ')}\n  </body>`)
    },
  },
}

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), firstPicture],
  // exclude 4 = DirSelector: `:dir(rtl)` stays as written. It was turned into a list of `:lang()`, which no mail ever has, so those rules did nothing.
  css: { postcss: { plugins: [noStickyHover] }, lightningcss: { exclude: 4 } },
  resolve: {
    // iconv-lite (used by the Outlook .msg reader in the preview page) needs Node's stream module; the browser stand-in
    // decodes with TextDecoder. See src/preview/iconvShim.ts.
    alias: { 'iconv-lite': resolve(import.meta.dirname, 'src/preview/iconvShim.ts') },
  },
  build: {
    rollupOptions: {
      // The app, and the sealed attachment preview page (Word, Excel, PowerPoint, mail, ZIP, TIFF).
      input: { index: resolve(import.meta.dirname, 'index.html'), preview: resolve(import.meta.dirname, 'preview.html') },
    },
  },
})
