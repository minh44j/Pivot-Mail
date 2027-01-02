# Pivot Mail — project instructions for Claude

## ⚠️ STANDING INSTRUCTION — "push" means push AND release the apps (Minhaj, 2026-12-08, STRICT)

"Release the app - you should release the app when i say push." Every time Minhaj says push: push to
`claude/vigilant-wright-beehd9` and `main`, AND release the desktop apps in the same go — bump the version in
`desktop/package.json` and `desktop/package-lock.json` (both places), commit, push, then dispatch
`desktop-release.yml` on `main` and wait until it finishes. Tell him when the new version is out.

## ⚠️ STANDING INSTRUCTION — Reference Generator stays the same as Pivot OS (Minhaj, 2026-11-22, STRICT)

"When we add any changes to reference number generator, it also should change in Pivot Mail as well."
`web/src/components/RefGenerator.tsx` is Pivot Mail's copy of the Pivot OS Reference Generator
(repo `minh44j/Pivot-OS-1.0`, `src/app/reference/page.tsx`; the Travel generator was removed from both apps on 2026-12-01 — Pivot Mail now refuses Travel cases with `travel_off`, old Travel cases stay readable).
Numbers and pick-lists come from Pivot OS through `web/api/cases/index.ts` → `/api/integrations/pivot-mail/*`
(see PIVOT_OS_LINK.md). Any change to the generator in either app is made in BOTH, in the same task:
the form here, `web/src/cases.ts`, `web/api/cases/index.ts`, a case in `web/tests/pivotos.test.mts`,
and the Pivot OS side (its app route AND its pivot-mail route; Pivot OS has a parity test for those).

## The look on a computer: the phone's deep blue (Minhaj, 2026-12-24: "make the desktop look amazing like our mobile", drawn first in Claude Design, approved)

`web/src/desk/desk.css` (loaded last) over `look.css`: `--night` with the arc of light (`DeskArc.tsx`; a light runs along it while mail is fetched, as on the phone, still otherwise) behind everything in light AND dark; far left the strip
of round mailbox buttons (bell, settings, account at its foot), beside it the folders as a glass card - two separate parts, in the order he knows ("i need the side bar layout like this");
list and open mail are one sheet with round corners that reaches the top of the window; the search box is inside it, above "All inboxes" and exactly as wide as the list, so it follows the divider (his wish 2026-12-24: "so many blank spaces"; never a bar of blue above the sheet again). The arc stands behind the mailboxes (`DeskArc side`). Closed sidebar = the card goes, the strip stays. Letters on the blue are set by variables on `.rail` / `.folders`: a menu
opened from there must be portalled or carry `.look`, or its words are white on white. Open mail: Archive, Flag, Delete, ... top right, Reply / Reply all / Forward at the foot. Writing: blue top, Send and tools at the foot, the bin a real button as high as Send at the right end. No "outside Pivot" pill or note, neither while writing nor reading ("frustrating … remove it entirely", 2026-12-26); only the red warning for a mail that pretends to come from Pivot stays.
Nothing open: `DeskHome.tsx` (icon, greeting, unread / flagged / drafts) on WHITE ("make it as white as the theme"), dark in dark. The design: https://claude.ai/artifact/BCJrC1orbtTRp5teDpDeXo
**The MESSAGE LIST is sealed off and stays ours** ("Keep the email list as it is in our design. Don't change.", 2026-12-22, twice): `index.css` gives `.list` its own earlier colours and font, and it uses `SolidIcon`. Never restyle or propose it. The high-importance mark and the clip stand left of the time (his wish 2026-12-29). Its Arabic is Noto Kufi Arabic like everywhere (his wish 2026-12-28), and a long Arabic line loses its end, not its beginning (`dir="auto"`).
Sizes and timings from `web/src/tokens.css` (`DESIGN_SYSTEM.md`); motion: `web/src/motion.ts`, `MOTION_DESIGN_SYSTEM.md`; other empty places keep their pictures (`EmptyScene.tsx`). No Hyperbox code or logo is used (GPL).

- **Opening on a computer** shows the screen itself with grey shapes, then the mails (`DeskStart.tsx`, his wish 2026-12-24, as on the phone); never "nothing here" in between (`looked` in App.tsx). Check: `audit/tools/start.cjs`.
- **New mail** is one button without a menu beside it (his wish 2026-12-28; the menu only said "New mail" again): a pill, the words in the middle (his choice "A" of four).
- **A conversation reads from the newest down** (his wish 2026-12-28: "the newest always should be on top and the oldest at bottom"): on screen, in print, in its own window and when copied. `ReadingPane` turns the order round only for drawing.
- **A draft inside a conversation** has its own red "Draft" and "Continue editing" on its card; Reply / Reply all / Forward stay and answer the newest mail that is not a draft (his report 2026-12-28: "i cant edit it … cant see reply all"). Only a page
  with nothing but a draft has "Continue editing" at its foot. Gmail gives a draft a new number at every save: not found = look for the conversation's draft (`openDraftReal`). Check: `sending.cjs`, "draft in a conversation".
- **With a filter or a search on, the open mail stays in the list** until another one is opened (his report 2026-12-30: "it then becomes read and not opening"; Unread dropped it the moment it was read and the page closed with it): `stay` in App.tsx, set wherever a mail is
  opened, computer and phone; the one before leaves 0.6 s later, so a double click never lands on the next row. Check: `interactions.cjs`, "filters on".
- **People are always round** (his wish 2026-12-28, "make everything circle only"): sender pictures, initials and the mailbox tiles, computer and phone; the buttons top right of an open mail are round too.
- **The strip** has a round New mail button that is ALWAYS there, folders open or closed (his wish 2026-12-28: "so we can avoid jitter when expanding and collapsing"): nothing in the strip may appear, go or move with the folders. The open / close button is a circle too.
- **The mailbox list is made of pills** like New mail (his wish 2026-12-28), 2px apart, everything on the same lines left and right; pointing is lighter than the open one; Add account is a pill below a hairline. The phone's top buttons, search box and search chips are round as well.
- **Folders inside folders, exactly as Gmail** (his wish 2026-12-28): Gmail's names "A/B/C" drawn as a tree (`folderTree.ts`; a folder whose outer one does not exist keeps its whole name), arrow before the icon, 16px a level (18 on
  the phone), open ones kept on the device (`pm.folders.open`), closed at first; a closed one counts what is inside. A folder shows ALL its mail (archived, any age), as Gmail. Rename / move / delete take the inner ones along
  (`renameFolder`, `deleteFolder`; refused halfway = old names back). Labels are written ONLY by a person's press there, never by itself. Check: `audit/tools/folders.cjs`, `web/tests/folders.test.mts`.
- **A mail put into a folder MOVES there, as in Gmail** (his choice 2026-12-28, "Move like Gmail"; dragging and "Move to folder", computer and phone): out of the Inbox / Junk / Deleted Items and out of the folder being looked at; other folders stay; a sent
  mail stays in Sent ("Added to"). Undo puts everything back. `filingOf` / `filed` in `gmail/ops.ts`. With single mails shown only that mail moves; conversations as one row move whole. The same for Delete, Archive, Junk, Snooze, read and flag (`moveRows`; until 0.11.55 one deleted mail took its whole conversation along in Gmail); only Ignore is always the whole conversation.
- **Agents** (his wish 2026-12-30, drawn first in Claude Design, approved: https://claude.ai/artifact/6mdKjZWgBoMxWvSurqQiwJ): a button on the To line, ONLY while From is a Pivot Shipping mailbox and the person is Pivot Shipping's ("for Pivot Shipping's mailbox only"; the
  server refuses Travel). `AgentsWindow.tsx`, `agents.css`, `agents.ts`: country, then its agents with sea / air / land; one goes to To, several to Bcc. ALWAYS live from Pivot OS (Enquiries, Agents; `/api/integrations/pivot-mail/agents` there, `?agents=` in `api/cases`), never
  stored; only the country codes used last stay on the device. Such a mail is not an RFQ in Pivot OS. Bcc or Cc alone is enough to send. Movement "smooth and buttery" everywhere in it (opening, closing, choosing, clearing, copying, the "added" moment). Check: `audit/tools/agents.cjs`.
- **Filters and colours are one list** (his wish 2026-12-31: "We need to combine filters and colors. Need to add and delete filters and colors", drawn first in Claude Design, approved: https://claude.ai/artifact/6SYXNdy4npzHVAfcyFNxxF). One row above the list (`FilterRow.tsx`: what fits, "+7", "+"), on the
  phone the filter button (`PhoneFilters.tsx`). A colour only ever means one of the person's OWN names, one colour = one name (`filters.ts`: the colour is the key); the fixed filters have a small sign. Fixed ones: all must fit; colours: any of them. "Colour categories" in Settings is gone, "Edit" there opens the same
  window (`FiltersWindow.tsx`). Which mail has which colour is a label in Gmail, "Pivot Mail/<name>", made at the first press, NEVER shown as a folder (`splitLabels`, `marks` on a mail). The list itself is each person's own (`app_users.filters`, migration 0010; `filterSync.ts`, kept on the device and sent later when the server is away).
  Rename = the label too; delete = the label goes 7 s later, after Undo, or at the next start (`pm.marks.gone`); no mail is ever deleted. Colours given before that day move to Gmail once. Checks: `audit/tools/filters.cjs`, `web/tests/filters.test.mts`.
- **Right mouse button on a mail = a short menu** (his wish 2026-12-31: "this long menu dont require … the long is only required mail's more three dot button"): Reply, Reply all, Forward, read, flag, colour, snooze, Archive, Delete (`ctx.short` in App.tsx). Everything else only behind a "…" (of the open mail or of a row). The phone keeps its sheet.
- **A flag on a conversation** stands on the mail its row shows, never on every mail in it: on or off goes by that one (`flagShown`; asking for "every mail" flagged it again instead of taking it off, his report 2026-12-31). Check: `folders.cjs`, "the flag goes on and off".
- **Taken off for good** (his list of 2026-12-30): templates and Quick Parts, "Preview as staff", the Style list on the writing line, and SHARED MAILBOXES ("we dont want that … normal inbox only"): one kind of mailbox, nothing about shared in Add account,
  Users and roles or the server. A second person who signs in to a desk's mailbox gets it too, its owner stays who it was. Never bring any of these back or propose them.
- **Settings** (same day): Users and roles = name, role, mailboxes, last active, and ONE "…" a person (`RealUsers.tsx`; the preview uses the same screen with `sample`). Last active and Staff performance show the real day ("Today, 12:20", "27 Dec, 16:47"), not an average time. Signatures: one mailbox at a time, which one is used on top, then the signatures as they look; the official ones from Pivot OS are shown, never edited; the name stands in one box only. A menu opened from Settings is put on `body`.
- **Staff performance is a pop-up** (his wish 2026-12-30, drawn first in Claude Design, approved: https://claude.ai/artifact/4NcSckfg8kNzRpWt6yaZbh): `PerformancePage.tsx`, `performance.css`, sums in `data/performance.ts`. People on
  the left with last active time or a green "Active now" (used in the last 5 minutes; asks again every minute), everyone or one person on the right, activity as heartbeat lines; a phone shows the list, then the person. Fair figures only: no
  percentage unless every mailbox was counted all the days before ("Counted since 21 Dec"), "Not counted yet" is never 0, and for everyone a mailbox several people open counts once. **Reply time and waiting** (`replies.ts`, his choice of
  five ideas): from who wrote when, clients only, worked out in the person's own browser 40 conversations at a time, 40 s after opening; the server gets minutes and counts, never a name or text (`0009_replies.sql`). No score, no ranking, no
  client names. Photos come from Pivot OS (`/api/integrations/pivot-mail/photos` there, `PersonPic.tsx`; also in Users and roles), no photo = initials. **Your own photo** (his wish 2026-12-31, "I want the photo instead of MM"): the round account button, beside "Good morning" in its menu and under You on the phone, for everybody (`useMyPhoto`, `?photos=me` = only your own); no staff photo = the Google one, then initials. Checks: `audit/tools/performance.cjs`, `tests/{performance,replies,activity}.test.mts`.
- **The writing line** (same day): Font and Size show what is at the cursor (`fontAtCaret`), blank when several; a size picked before typing is put right as the first letter arrives (`sizeTyped`). The focus ring stands INSIDE a button (the line cuts off what sticks out). Tab in Subject goes to the text.
- **The official signature is one locked look** (Minhaj, 2026-12-30: "no change in style or layout … same size, same font everywhere"; Pivot OS `docs/Email_Signature.md`): `officialSignature.ts` lets that ONE table (known by its pictures on pivotscl.com / pivottmc.com `/signature/`) keep every style, gap and phone
  link, chosen, pasted, in a draft or quoted. Before, its colours and gaps were taken off. A new CSS property there is added to its list. Check: `interactions.cjs` ("the official signature is never changed").
- **A pasted table** gets lines only when it is a table of data; a signature or anything else laid out with a hidden table stays plain, without the table tools (`onlyLayout` in `compose/paste.ts`, marked `role="presentation"`). Checks: `interactions.cjs`, the stories under "settings, signatures, writing line".
- **The contact card** (`SenderCard.tsx`) comes and goes at once with a small movement (same day): 60 ms, only so that it stays quiet when the pointer flies past and can be reached over the gap (`.sc-bridge`). Never a wait again.
- **First page of a new person** (signed in, no mailbox yet; his wish 2026-12-28, "pictorial guide"): `Welcome.tsx`, one Connect button and drawn pictures of what Google shows
  next (`ConnectGuide.tsx`, also in Add account). A failed try says why there and stays. Check: `audit/tools/welcome.cjs` (it was once a strip 12px high and nobody noticed: we all have mailboxes).
- **Homepage** (his wish 2026-12-24, like app.pivotscl.com): nobody signed in, in a browser = `web/src/home/Home.tsx`, what Pivot Mail is, pictures of it, Sign in opens the card as a pop-up (`SignInCard`). PLAIN WHITE, black words and buttons, no blue and no arc (his word, 2026-12-27: "website should be plain white"); so are the first loading page and the sign-in page (`data-out` on the page). Its pictures show the app in Pearl. The top offers the apps, Download for Mac / Windows, the visitor's own first (his wish 2027-01-01, "instead of sign in button"); Sign in stays top right, and on a phone. The app on a Home Screen
  goes straight to the card; the desktop app has its own window. Pictures: `audit/tools/homeshots.cjs` makes them again from the sample mails when the look changes; never a real mail there.

## Themes (Minhaj, 2026-12-27: "different type of themes, to change the purple", drawn first in Claude Design, "Build all three")

**What everyone has until they choose (his wish 2026-12-28): Pearl, light, and every mail on its own row ("non conversation view").** `firstLook` in themes.ts,
the same in theme.js; whoever had switched to dark mail before there were themes keeps Night, dark. Grouping is a switch in Settings and the "…" menu (`pm.threaded`).

Night (deep blue, the first look), Graphite (black, silver light), Pearl (pale; with dark mail its own slate-blue ground), Emerald (deep green). Chosen
under Settings, Theme (also the picture menu) on a computer and under You on a phone: `ThemePick.tsx`; every theme has Light / Dark (his wish the same day). Kept on the
device (`pm.look`; `pm.theme` for Night and Emerald, `pm.theme.graphite` starting dark, `pm.theme.pearl` starting light). A theme is ONLY the values in `web/src/themes.css` (`--night…`, `--arc…`, `--glow…`): never write a colour of the ground
in desk.css, phone.css or an arc again. The list of themes stands in four places that must agree (`web/tests/themes.test.mts` checks it and the contrast):
themes.css, `themes.ts`, `public/theme.js` (before the page is drawn), `GROUNDS` in `desktop/src/main.ts`. The homepage and sign-in are plain white. The
MESSAGE LIST never changes with a theme. Check: `audit/tools/themes.cjs`. The design: https://claude.ai/artifact/QyEPXuXG9mzVgBRboFcCDL

**One dark switch** (his wish 2027-01-02): Dark mode turns the open mail dark too; the reading pane has no sun / moon of its own. A mail's own `prefers-color-scheme` rules are switched off (`oneScheme` in `MessageBody.tsx`), else dark words on dark. Check: `audit/tools/darkmail.cjs`.

## Speed (Minhaj, 2026-12-26: "our app is totally slow all over … make it lightning fast", STRICT)

Fast means no waiting; the movements themselves keep their soft timings. After any change to starting, syncing, the list or alerts run
`audit/tools/speed.cjs` (limits in ms with a slow phone, 5 mailboxes, thousands of mails; plus the safety stories).
- **Server region**: `web/vercel.json` `regions: ["bom1"]` (Mumbai), beside the database (Supabase `ap-south-1`) and the people. It ran in
  Washington until then: every database question crossed the ocean, 1.6-2 s an answer. Never take it out.
- **Never white at the start** (his word 2027-01-02, "fix it definitely"): (1) an iPhone is given its own launch picture for each theme (`public/launch/`, made by `audit/tools/launch.py`, named in `public/theme.js`; the phone takes it at the moment the app is ADDED to the Home Screen; a new iPhone size must be added there); (2) the page comes
  from the device at once, never from the network first (`sw.js`; a new version is taken when the app is put away, or offered); (3) the first picture stands in `index.html` itself (`#pm-first`: ground and empty sheet, 66 px under the clock), with the style sheet and the program after it (`firstPicture` in vite.config.ts). Check: `audit/tools/first.cjs`.
- **It always loads** (his report 2027-01-02: "white screen is not about color, it's not loading"). Four causes, each shown on the live version first: a phone that was put away reloaded itself for a new version and froze half way (`update.ts`: never on a phone put away; `keepNewest` before any reload); a new page was kept before its program had arrived, and the
  full store threw out the program itself (`sw.js` `store`, `trim`); a file that never answers was waited for 30 s (now "Open again" after 10). And `Safe.tsx`: falls over while drawing = starts anew by itself, a line `stage=draw` in the server log. Check: `audit/tools/loading.cjs`.
- **The Windows and Mac apps are never left white** (his report 2027-01-02, "it's on windows and mac app"): until then nobody noticed when the page was gone, and an empty window stayed until the app was quit. `neverWhite` in `desktop/src/main.ts`: the page fell over, is stuck (running in circles; an open print window is not), never gets
  an answer (20 s; a download is not that), came but was not drawn, or lost its picture after sleep / the tray / a graphics fault = opened or drawn again by itself; four falls in five minutes = "Pivot Mail stopped | Open again". Graphics faults three times = drawn without the graphics card for 30 days (`softUntil`). Each leaves a line `stage=app` in the server log.
  A mail in a window of its own opens again with its text. Check: `desktop/test/white.cjs` (also run on real Windows and Mac before every release).
- **Never a blank window** (his report 2027-01-01): `public/theme.js` fetches the program again if it is lost on the way (3 times), then says "Pivot Mail did not finish opening. Open again". Check: `audit/tools/blank.cjs`.
- **A computer whose network keeps changing** (his Mac, 2027-01-01: ERR_NETWORK_CHANGED, "there is a proper connection"): Chromium drops everything on its shared connections at each change. The app (`netTrouble` in `desktop/src/main.ts`) loads the page again without a word and, after three changes in ten minutes, starts with plain connections (`steadyUntil`, 30 days): 24 of 80 answers lost before, 0 of 72 after. Check: `desktop/test/netchange.cjs` (really changes the network here; root on Linux).
- **Opening** (`instant.ts`): who is signed in and their mailboxes, as the server last confirmed (`pm.me`), plus the first screenful of each
  mailbox (`front:<id>` beside the mail) show at once; the server is asked meanwhile and still decides (signed out = sign-in page, another
  person = everything wiped first, 14 days at most without its word). No answer (offline) = the mails stay and it asks again.
- **A tapped alert** opens its page at once with grey shapes and fetches that one mail (`bringOne`; the alert's address carries `&t=` the
  conversation). It never waits for a sync or looks through mailboxes.
- Mailboxes sync, poll and open **side by side**, never one after another; one key request per mailbox (all through `gmail/client.ts`); the
  newest 100 are shown before the rest is asked for; the top 8 mails are fetched ahead when things are quiet.
- **Google's allowance** (his report 2026-12-31, "too many requests"): 6,000 units a MINUTE for each person, all devices together, and the prices of May 2026 (a mail's headers 20, with its text 60, a conversation 40 / 120); projects younger than May 2026, like ours, have no other. All in `spend` /
  `costOf` (`gmail/client.ts`): a person first, syncing next, counting answers last. Anything new that asks Gmail goes through there. The newest 100 are re-read only where the change log does not reach back, else 20. Check: `audit/tools/quota.cjs`.
- **Trouble at Google is never shown** ("even there is an error - it shouldnt show", same day): no line, no banner; it tries again by itself, and "Synced 18:42" at the foot tells the time. Only "You are offline" and a mailbox that must be signed in again are said. For us: one line an hour in the server log (`stage=sync`; code 0 = no answer at all, the line).
- **The foot tells the truth** (his report 2027-01-01, "not synced, still shown as synced"): "Synced 18:42" only when the folder AND the change log really came through; else "Last synced 18:42" / "Not synced yet" with a grey dot (`behind`, `pm.lastsync`). A question whose answer got lost on the way (Wi-Fi change, VPN) is asked again at once, for our key and for Gmail; never a change, which may have arrived. Check: `quota.cjs`, "line".
- **Drawing**: thousands of mails are gone through at every change, so no `localeCompare` on dates (`newestFirst`), no new `Intl` / `toLocale…`
  per row, counts in one `useMemo`, no joined-text keys. Never wrap `setMessages` in `startTransition` (it goes round without end with the
  layout effect for scheduled mails: React error 185).

## The cursor while writing (Minhaj, 2026-12-16 and again 2026-12-24, STRICT)

"Smooth flow of typing", no hard blink: `SmoothCaret.tsx` glides and fades in the mail text on the computer. It was once taken out in a speed clean-up; never again.
Check with `audit/tools/caret.cjs` (place, glide, fade) and `audit/tools/typing.cjs` (speed).

## Arabic while writing (Minhaj, 2026-12-28: "why compose pane dont have our preferred arabic font?")

Shown in Noto Kufi Arabic in the mail text and the signature editor, also inside text with a font of its own (`compose/arabicShown.ts`: a rule of the page for each font named, never
a change to the mail). What is SENT does not name our font (`arabicFontOff`): a first font the reader lacks makes Outlook show Times New Roman. Check: `audit/tools/arabic.cjs`.

## Notices ("toasts") (Minhaj, 2026-12-23: "premium look, minimal and classy")

`Notices.tsx`: a slim ink-dark pill in light and dark, only as wide as its words, a thin drawn sign in soft green / coral / grey, Undo behind a hairline (same
button on computer and phone; Ctrl+Z still works). No badge, no time line. Bottom right on a computer, bottom middle on a phone, where a finger pushes it away.

## Undo send (Minhaj, 2026-12-29: "to undo what we have sent, with CTRL Z … not active as default")

OFF until a person picks 5 / 10 / 20 / 30 seconds in Settings, "Undo send" (`sendPrefs.ts`, kept on the device). On: the mail waits in the outbox (`holdUntil`) and a "Sending… | Undo" pill, read from the
outbox itself (there after a reload and for a mail written in its own window). Ctrl+Z takes back the LAST thing done, a held mail or a delete / move (`realUndo`, `send`). Sending and taking back are one step of the
database each (`takeJob`, `updateJob` in `outbox.ts`): a mail goes or opens again, never both. A phone that is put away sends it at once (it would sleep). "Retry now" leaves mail that waits on purpose alone. Check: `sending.cjs`, "undo send".

## Two sizes on a computer (Minhaj, 2026-12-29: "Build two sizes")

**Screen size** = everything (`screenSize.ts`): Ctrl / Cmd with + - 0 and Settings, 80 to 150%. In the apps the window itself is zoomed (`screenSize` in preload, `applyScreen` in main.ts, kept in the app's settings file; a
small window shows only as much as leaves 1000 px for the page). In a browser it is the browser's own zoom: never catch those keys there. **Mail text size** = only the open mail or the one being written: the − % + buttons,
Ctrl and the wheel. Mac: Cmd+0 belongs to the size, so "Pivot Mail" in the Window menu is Cmd+1. Checks: `interactions.cjs` ("Ctrl with + - 0"), desktop e2e D76-D80.

## The phone app (Minhaj, 2026-12-22: "completely usable like a normal app … just like Outlook on mobile")

Under 900px wide Pivot Mail draws its own phone screens, all in `web/src/phone/` (`PhoneMail.tsx` the frame, `PhoneList.tsx` the list and
swipes, `back.ts` the Back button, `phone.css`). The computer's screens and list are never drawn there and must not change with it.
Measures follow Outlook on the iPhone (Minhaj, 2026-12-23, "our app in mobile is too big"): 86 px a mail with two lines of its text, no lines between, a
floating Mail / You bar beside a round New mail button. The top (same day, from his reference, "a premium look like that"): deep blue `--ph-night` in
light and dark, a still arc of light, glass buttons, the views (Unread, Flagged, Files …) inside a filter button, never a row of them (his word, 2026-12-23), the list as a sheet with round corners; `theme-color` in index.html matches. The open mail, writing and You have the same top
(`Arc.tsx`) and round sheet. The folders at the side too (his choice "A", 2026-12-23): three glass buttons for all mailboxes, a coloured tile with initials per mailbox, the open one as a card. Top left is always the Pivot Mail icon (`.ph-logo`). Movements are slow and soft everywhere (his "smooth and creamy", 2026-12-23: `--ph-ease`; on the phone a third shorter since 2027-01-02, "timing is too slow?": a mail 350 / 340 ms, folders and menus 400, writing 380 / 300, a deleted mail flies on while the list already closes up; `--ease`, 260-380 ms on the computer); check them with `audit/tools/phone-smooth.cjs`. No `:hover` counts on a phone (`noStickyHover` in vite.config.ts): the grey ground stayed after a tap. Swipe right = delete, left = flag (each person can change it under You). Menus come up from the bottom; every window closes with Back
(`usePhoneBack`); in the iPhone's Home Screen app nothing is put in the history (the iPhone would slide old pictures in from the right edge, 2026-12-23) and the push from the left edge is our own (`back.ts`, `own`). PDFs are drawn by us on phones (`PdfPages.tsx`; an iPhone leaves its own viewer white), only the pages near the screen; check with `audit/tools/pdf.cjs`. Opening the app shows the home screen at once with grey shapes, then the mails rise in (`PhoneStart.tsx`, his wish 2026-12-23; the logo page only for someone not signed in); check with `audit/tools/start.cjs`. Text size: − 100% + in both "…" menus (his wish 2026-12-23; `stepText` in `prefs.ts`, `--tz` in `phone.css`, 85-150%, kept on the phone; the row height follows it). Answering a wide mail: the quoted part is only SHOWN smaller so it fits (`phone/fitQuote.ts`, 2026-12-26), it is sent at its own size. After any change run `audit/tools/phone.cjs` (real finger movements) as well as the computer checks.

**Writing on the phone is one calm sheet** (Minhaj, 2026-12-28, with Apple's Mail as his reference: "very congested, tool bar shouldn't be there"): round X and Send, clip and "…", a large title, To / "Cc/Bcc, From" as ONE line
until tapped / Subject, then the text on the sheet itself, also in dark (no white box; the computer keeps its white sheet). No formatting bar unless asked for under "…", Text format. In dark the text is only SHOWN turned over (a filter):
never set a light letter colour there, the browser's own editing writes it into the mail. The strip with arrows and a tick on the keyboard is the iPhone's own and cannot be taken away. Check: `phone.cjs`, "a calm page".

**Let go = it carries on at the finger's speed** (audit against Outlook, 2027-01-02, his "very cheap feel"): everything a finger pushes (a mail, the folders, a menu, a small window, going back) goes through `phone/spring.ts`; before, it
stopped when let go and set off again with a fixed curve. Never end a push with a plain transition. Taps keep their soft timings. A push back at the end counts as "stay". Small windows (`.modal.small`) are pushed down by `installSheetDrag`. A push to the right from the LEFT THIRD of an open mail or a setting goes back, also over the mail's own text (`listenEdge`, "very hard to reach", same day); a fifth of the screen or a small flick is enough; the mail before comes from further right. In the Home Screen app the left edge of the list
opens the folders (`onEdgeOpen`) and never swipes a mail. A window made for the computer gets its phone form in phone.css (Move to folder, names in To, Find). Checks: `phone.cjs`, "let go", "the left edge brings", "move: a sheet", "small windows". The audit: see `git log`.

**No jump as a screen arrives** (his recording, 2027-01-02, "very sluggy"; no picture was lost, things jumped): a box in a moving sheet is focused only once it has landed, an unseen one brings the keyboard up meanwhile (`phone/focusAtRest.ts`; else an iPhone pushes the whole page up);
the sheet that goes down is as high as the screen, not as the room above the keyboard; a wide mail's width is known before it is shown (`phone/mailWidth.ts`); Mail / You never turn see-through. The clock of the writing page waits until the pictures really flow (`fromFirstPicture` in motion.ts; his second recording: the keyboard keeps an iPhone busy 0.1 s and the page was first seen half way up); closing, it is on its way
before the app does its work (`leaveFirst`), 380 ms up, 300 ms down without a creeping end. On Android the keyboard makes the page itself smaller: the writing page goes by the height without it (`--way`, `sheetWay` in viewport.ts).
Checks: `phone.cjs`, "his recording", "first picture", "Android: the keyboard"; in the real Android app: `android/moves.cjs` (workflow "Android app"; that pretend phone is too slow to judge smoothness).

**The four of 2027-01-02** (drawn first, his "build all four"; https://claude.ai/artifact/4KRGjn1miGRojAhKyBBn4m): (1) the top gets smaller while the list goes down and comes back going up (`data-small` on `.ph-mail`, only transforms); which mailbox = a small letter on the sender's
picture (`.pr-box`), a colour = a dot beside the subject, nothing lies over the text any more. (2) The foot of an open mail: "Reply to <name>…" as a box, Reply all and Forward round. (3) An open mail pushed sideways = the next / previous one in the list (`phone/turn.ts` the finger, also inside the mail's
frame; `phone/TurnPage.tsx` the page that comes along; never two files that differ only in a capital letter: a Mac takes them for one); "After delete" (list, next, before; `pm.after`, list at first). (4) Everything that can be set is ONE line under You; what needs more opens its own page (`phone/Page.tsx`; rows shared with the computer's window by `topic` in SettingsPage). The Settings window is for
the computer only. Checks: `phone.cjs`, "the top gets", "from an open mail", "after Delete", "You: every".

## The Android app (Minhaj, 2027-01-02: "Shall we create the android app then?")

`android/` (its README): Pivot Mail full screen in the phone's own Chrome, a free private app for each company's Google Workspace. Screens come from the website: a website push updates it, a new app file only for changes in `android/`. The signing key is never in
this public repository; he keeps it. `web/public/.well-known/assetlinks.json` must name both apps, or an address bar shows. Check: workflow "Android app".

## Work done while Pivot Mail is closed (Minhaj, 2026-12-23: "do phone alerts, send later with the app closed")

- Send later: the finished mail is saved as a DRAFT in the person's own Gmail; our database (`scheduled_sends`) holds only the draft's id
  and the time. `web/src/away.ts` hands it over, `handOver` in `App.tsx`; once handed over ONLY the server sends it (a mail that was
  offered never goes from the device until the server has given it back). Not handed over (offline, server down) = it waits on the
  device as before and says so.
- Phone alerts: every minute the server looks at Gmail's change list of mailboxes whose person has alerts on, and sends the sender,
  subject and first line encrypted to that phone. Nothing of a mail is stored or logged on the server. Keep it that way. The look (2026-12-23): sender's name (our own mailboxes by their name), subject, then the first words without the greeting. The line "from Pivot Mail" is the iPhone's own and cannot be removed, also not with "Pivot Mail" as the title (he tried).
- An alert goes out in the form an iPhone (iOS 18.4+) shows by itself (`payload` in `api/_lib/push.ts`, `web_push: 8030`), with the plain fields beside it for `sw.js` on
  other phones: with the app closed the service worker was not always woken (his report, 2026-12-23). It needs the phone's address (`push_subscriptions.site`, 0008).
- The timer is in the database (`background_tick`, pg_cron, `web/db/migrations/0007_away.sql`), calls `web/api/background.ts` with a
  random password from the vault, and only when there is something to do.
- Vercel's free plan allows 12 server functions; `web/api` now has exactly 12. A new endpoint goes into an existing file.
- Checks: `web/tests/away.test.mts`, `audit/tools/sending.cjs` ("send later" stories), `audit/tools/alerts.cjs`.

## ON HOLD: New RFQ, joined to Pivot OS (Minhaj, 2026-12-30: "Hold On this build. remember it, but we will check this later")

Designed, NOT built. Do not build it until he says so. Design (page "With Pivot OS"; page "Mail only" is the simple version): https://claude.ai/artifact/UWdZgnz8akpW2zokSHijh2
- **New RFQ** button under New mail (a small round one in the strip, always there; on the phone an "RFQ" pill above the round New mail button). Only for Pivot Shipping mailboxes. New mail and its Agents button stay as they are.
- Steps: Enquiry (new, or one open in Pivot OS) → Agents (found by route and mode) → Mail → Send. Subject and text are the person's OWN, starting empty ("shouldnt be template"); only "Dear <agent's name>" is there, changeable; "Shipment details" is a button. One mail to each agent from
  the person's own mailbox, a tick each, only a failed one is tried again. "Write without an enquiry" = the mail-only way. Beside an agent's reply: the enquiry and its rates.
- One road: Pivot OS's own `createEnquiry` and `sendRfq` (15 agents at most, enquiry number stays in the subject), called through signed `/api/integrations/pivot-mail/*` routes. Nothing kept twice.
- Missing on that day: staff had no Pivot OS logins (only his; an enquiry needs an owner, so `readAndAuthenticate`); the old Reference Generator must stop the same day (both give PS + YY + 5 digits); Pivot OS sends RFQs as plain text without attachments; his rule: logins and rights = remind him to switch to Fable.

## Reference Generator on/off switch

**Currently HIDDEN** (Minhaj, 2026-11-25: "please hide the ref gen button"). History: hidden 2026-11-23 while Pivot OS
updated it; shown again 2026-11-24 ("Show the ref number generator"), after mirroring what changed in Pivot OS meanwhile (#504: pivot-mail mint reads `cargo`, port search reads `mode`; #508:
lookup also returns typed places — same fields). Switch: `web/src/features.ts` `REF_GENERATOR` (false hides the Ref No.
button and "New mail with a reference number"). Change it only when Minhaj asks; when turning it back on, apply the
parity rule above to whatever changed in Pivot OS meanwhile.

Write to Minhaj in plain, everyday English; he is not a developer.
