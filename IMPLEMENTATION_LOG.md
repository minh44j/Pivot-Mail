# Implementation log: interface audit, 22 December 2026

No new dependency was added. Sending, Gmail and the server were not touched.

## Typing
- `Composer.tsx`: a key press no longer redraws anything. The text is read from the editor 400 ms after a pause (at the latest every 5 s) and at once on send, close, save and discard, so nothing typed can be missed.
- `ComposeToolbar.tsx`, `TableTools.tsx`: button states follow the cursor 80 ms later and only when they change.
- `index.css`: the animated cursor, smooth scrolling and `optimizeLegibility` were removed from the editor. **This replaces the fading cursor asked for earlier**: the audit brief asks for the native one.
- Our own right-click menu in the writing window was removed. The desktop app's menu (`desktop/src/main.ts`) and the browser's menu show the spelling suggestions, now also in the Subject.

## People
- `MailDetails.tsx`, `ReadingPane.tsx`: names and addresses are selectable text; click, right-click or Enter opens the person's menu; resting shows the card.
- `RecipientField.tsx`: each person once; ← → Delete Enter; right-click menu (copy, copy all, edit, remove); scrolls when long.

## Keys, menus, tooltips
- `Tooltips.tsx` (new): one tooltip for every icon button, after 450 ms or with Tab.
- `menukeys.ts` (new): arrow keys, Home and End in every menu.
- `ContextMenu.tsx`: shows shortcuts; used for attachments and people too.
- `App.tsx`, `shortcuts.ts`: R, A, F; Ctrl+A in the reading pane; Enter with the pane hidden; Enter presses the focused button; Undo after Discard.

## Layout
- Writing and reading buttons stay on one row by dropping words before icons (container queries in `look.css`).
- Minimise folds the mail being written to a title bar. When the reading pane is very narrow, the writing window is at least 440 px and lies over part of the list.
- Settings, Shortcuts, Find in mail and Search as in `UIUX_AUDIT.md`.

## Removed
The dead "Save to Drive (Phase 2)" item, and four stray test pictures in `web/` that nothing used.

## Visual design round
- `tokens.css` (new): one set of sizes, spaces, heights, timings and layers. A script moved the raw values in `index.css` and `look.css` onto it, skipping every rule the message list uses.
- `Icon.tsx`: five sizes, one line thickness.
- `look.css`, last part: alignment, hover, fields, settings, windows, menus.
- `SignIn.tsx`, `desktop/static/signin.*`, `desktop/static/offline.*`: the same quiet card. Texts, steps and scripts are unchanged.
- `main.tsx`: measures the scroll bar, so mails line up with the subject on Windows too.
