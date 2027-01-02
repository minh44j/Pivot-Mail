# Motion in Pivot Mail

**The change happens at once; the movement plays on top of it.** Nothing waits for an animation, and nothing on its way out can be pressed.

| Name (`web/src/tokens.css`) | Time | For |
|---|---|---|
| (press) | 90 ms | A button answering a press |
| `--t-hover` | 180 ms | Colour under the mouse, a window going away |
| `--t-open` | 260 ms | Menus, details, notices, tooltips |
| `--t-move` | 380 ms | Things that travel: mails, the writing window |
| (scenes) | 3.5 to 6.5 s | The pictures in an empty reading area |

Curve: `--ease` (starts softly, lands softly; never more than about 8 % of the way in one picture. Minhaj, 2026-12-23: "superfast, not smooth and creamy"); going out ease-in-out; the pictures ease-in-out. No bounce.

## What to use
- **Something changes place** (opens, folds, is removed): wrap the change in `glide(which elements, change)` from `web/src/motion.ts`.
- **A window or menu closes:** nothing to do. `installLeaving()` handles every `.modal-backdrop`, right-click menu, person card and notice.
- **The writing window changes size:** `resizeComposer(change)`.
- **Nothing to show in the reading area:** `EmptyScene` with a `kind`. Each moving part is its own `svg`, at most three.

## Rules
1. Move only `transform` and `opacity` (the growing writing window also uses `clip-path`). Never width, height, shadow or blur. The sidebar and folder groups are the older exception; they are short and measured.
2. Nothing in the writing area moves, with one exception he asked for twice: the cursor (`SmoothCaret.tsx`), a line over the text that glides and fades. The text itself is never animated.
3. The message list keeps its own motion.
4. An icon moves only when what it says changes.
5. Endless movement only in the empty pictures and while something is really loading. The pictures rest when the window is in the background.
6. "Reduce motion" switches off everything except colour changes.
7. A folder is called empty only after its mail was looked for: loading, no connection, failed, no search results and empty are five different pictures.

## On a phone (Minhaj, 2026-12-23: "classy and premium")
Screens cover everything and travel further, so they get 340 to 450 ms (`--ph-open`, `--ph-mid`, `--ph-long`; a third shorter since 2027-01-02) and the same soft curve (`--ph-ease`). No live blur, moving corners or redrawn glow: an iPhone stutters on them. A mail slides in while the list steps back into the shade; the mail just read glows once on return. The writing screen rises and the app behind it becomes a card; sent, it gathers itself and flies up; closed, it goes down. Files and Settings rise and go back down. Markers (views, Mail / You) slide. New mail settles in from above. While mail is fetched a light runs along the arc. `audit/tools/phone-smooth.cjs` measures all of it on a slowed processor.
