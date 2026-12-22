# Pivot Mail design system

Values live in `web/src/look.css` (the look) and `web/src/index.css` (structure). Use the names, never a raw colour.

**The message list is separate.** `.list` keeps its own earlier colours, font and solid icons (`SolidIcon`). It is not restyled.

| Part | Rule |
|---|---|
| Font | Geist (`--font`) |
| Ground, panels | `--ground` grey, `--surface` / `--content` white (dark: near black) |
| Text | `--label` main, `--label-2` secondary; at least 4.5:1 |
| Accent | `--accent` for focus and links; `--accent-fill` (black, white in dark) for the one main button |
| Red, orange | Only delete and warnings |
| Corners | `--r-sm` 6, `--r-md` 8, `--r-lg` 12 px |
| Icons | `Icon` (Lucide, thin line). One meaning per picture: `book` immersive reader, `speaker` read aloud, `access` accessibility |
| Mailbox colours | `--acc-1` to `--acc-8` through `accountColour.ts` |

## Behaviour
- **Icon-only button:** needs `aria-label`. The tooltip comes by itself; give a `title` only to say more.
- **Menu:** `ContextMenu` for right-click menus (portal, stays on screen, Escape, arrows, `hint` for a shortcut). Any other `role="menu"` gets arrow keys from `menukeys.ts`.
- **Highlighted line:** `--fill-2` with normal text, never a black bar.
- **Dialog:** `modalfocus.ts` keeps the focus inside and gives it back.
- **Row of buttons:** one row at every width; drop words first, keep the icon and its name.
- **Throwing away:** offer Undo in the notice rather than asking first.
- **Motion:** 110 to 200 ms, only to show where something came from; none with reduced motion. Never on the text cursor.
- **Writing area:** native `contentEditable`, native cursor, native right-click menu. Do no work per key press.
