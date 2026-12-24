# Pivot Mail design system

Sizes, spaces, timings and layers live in `web/src/tokens.css`, colours in `web/src/look.css`, structure in `web/src/index.css`. Use the names, never a raw number or colour. Check with `audit/tools/styles.cjs`, which measures what is really drawn.

**The message list is separate.** `.list` keeps its own earlier colours, font and solid icons (`SolidIcon`). It is not restyled.

| Part | Rule |
|---|---|
| Font | Geist (`--font`) |
| Ground, panels | Computer and phone: `--night` deep blue with the arc of light, glass (`--glass`, `--glass-edge`) on it, one sheet (`--content`) with `--r-sheet` corners (`desk/desk.css`, `phone/phone.css`) |
| Text | `--label` main, `--label-2` secondary; at least 4.5:1 |
| Accent | `--accent` for focus and links; `--accent-fill` (black, white in dark) for the one main button |
| Red, orange | Only delete and warnings |
| Corners | `--r-sm` 6, `--r-md` 8, `--r-lg` 12 px |
| Icons | `Icon` (Lucide, thin line). One meaning per picture: `book` immersive reader, `speaker` read aloud, `access` accessibility |
| Mailbox colours | `--acc-1` to `--acc-8` through `accountColour.ts` |

## Measures

| Part | Values |
|---|---|
| Letters | 11 badges · 12 metadata · 13 interface · 14 reading and writing · 15 section titles, sender · 18 windows · 25 subject · 28 figures (16 for boxes on a phone) |
| Weights | 400 text · 500 labels · 600 strong. Nothing heavier |
| Space | steps of 4 px. The reading and writing panes start 28 px in; the sidebar 20 px in |
| Heights | 24 inside a control · 28 folders, small buttons · 32 buttons, menu lines · 36 boxes · 44 on a phone |
| Icons | 14 · 16 · 18 · 20 · 24, always a 1.35 px line. `Icon` rounds any other size to the nearest one |
| Motion | 140 ms under the mouse · 180 ms menus · 220 ms windows |
| Shadows | `--card-edge` cards · `--shadow` menus and windows · `--knob` switches |
| Meaning | `--success` `--warning` `--error` `--unread`; `--label-3` for the quietest text |

A received mail, a signature and the text being written keep their own letters: none of these rules reach them.

## Behaviour
- **Icon-only button:** needs `aria-label`. The tooltip comes by itself; give a `title` only to say more.
- **Menu:** `ContextMenu` for right-click menus (portal, stays on screen, Escape, arrows, `hint` for a shortcut). Any other `role="menu"` gets arrow keys from `menukeys.ts`.
- **Highlighted line:** `--fill-2` with normal text, never a black bar.
- **Dialog:** `modalfocus.ts` keeps the focus inside and gives it back.
- **Row of buttons:** one row at every width; drop words first, keep the icon and its name.
- **Throwing away:** offer Undo in the notice rather than asking first.
- **Under the mouse:** the ground changes softly; nothing moves, grows or jumps.
- **Boxes:** no box around a single mail, a settings page or the lines of a new message. Cards only separate things that sit side by side.
- **Window buttons:** right-aligned, the main one last.
- **Motion:** 110 to 220 ms, only to show where something came from; none with reduced motion. Never on the text cursor.
- **Writing area:** native `contentEditable`, native cursor, native right-click menu. Do no work per key press.
