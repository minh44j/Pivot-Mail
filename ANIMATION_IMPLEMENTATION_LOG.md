# Motion: what was done

No animation library was added. Sending, Gmail and the server were not touched.

- `web/src/motion.ts` (new): `glide`, `useGlide`, `resizeComposer`, `composerExit` (moved here from `App.tsx`), `installLeaving`, `installRest`.
- `web/src/components/EmptyScene.tsx` (new): 18 pictures and their words. Shown at twice the first size, as asked.
- `App.tsx`: decides which picture is true. With a real mailbox it says "Nothing from the last 90 days. Search to look further back." instead of claiming there never was any mail.
- `ReadingPane.tsx`, `Composer.tsx`, `RecipientField.tsx`, `Notices.tsx`: use the above.
- `modalfocus.ts`, `menukeys.ts`: ignore what is on its way out.
- `look.css`, last part: the CSS side.

## Not done, and why
- **The message list and its own small "Nothing in this folder" note:** not to be changed.
- **Phone, and reading pane hidden:** there is no reading area beside an empty list, so the pictures do not show there; the list's own note does.
- **"No attachments in this conversation":** there is no such screen. The Attachments filter has a picture instead.
- **Floating particles:** left out; they add work and noise.
