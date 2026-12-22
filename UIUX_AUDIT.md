# Pivot Mail: interface audit

Date: 22 December 2026. Compared: commit `9d4ce3d` (before) with the work of this audit (after).
Method: 59 screens and states of the sample mailbox (`#demo`) were opened, photographed and checked by `audit/tools/crawl.cjs`, at desktop (1440), laptop (1180), tablet (820) and phone (390) width, light and dark. The code behind every finding was read before it was changed.

Priority: **P0** blocks work or loses something, **P1** hurts daily use, **P2** visible flaw, **P3** small.

| # | P | Where | Finding | Cause | State |
|---|---|---|---|---|---|
| 1 | P0 | Writing | Letters appear late, much worse in long replies | Every key press copied the whole mail and redrew the writing window | Fixed |
| 2 | P1 | Writing | The text cursor could be invisible while typing | An animated (fading) cursor kept running between keys | Fixed: the native cursor |
| 3 | P1 | Writing | No spelling suggestions on right-click in the Subject box | Our own Cut/Copy/Paste menu replaced the system one | Fixed: the system menu everywhere in the writing window |
| 4 | P1 | Reading | Addresses could not be selected with the mouse; names in the To/Cc line had no menu | They were buttons | Fixed |
| 5 | P1 | People boxes | The same person could be added twice | No comparison of addresses | Fixed |
| 6 | P1 | People boxes | People could not be reached with the keyboard; a long list pushed the message away | Missing | Fixed: arrows, Delete, Enter; the box scrolls after about four lines |
| 7 | P1 | Writing | Discard threw a mail away for good, beside other buttons | No way back | Fixed: Undo |
| 8 | P1 | Everywhere | Enter on a focused button jumped to the reading pane instead of pressing it | The list shortcut caught the key first | Fixed |
| 9 | P1 | Everywhere | Icon buttons had no visible name, or a slow browser one | Only hidden labels | Fixed: one tooltip for all |
| 10 | P1 | Menus | Arrow keys did not work in most menus | Each menu was built alone | Fixed once for all |
| 11 | P1 | Phone, laptop | The writing buttons were cut off (phone) or took two rows (laptop); the reading buttons too | Fixed widths | Fixed: one row at every width |
| 12 | P2 | Writing | No way to put a mail aside and read another | Missing | Added: Minimise |
| 13 | P2 | Attachments | Right-click menu held a dead "Save to Drive (Phase 2)" | Placeholder | Removed |
| 14 | P2 | Menus, lists | Black bar on the highlighted line, small text unreadable on it | Old accent colour | Fixed: soft grey |
| 15 | P2 | Reading | R, A, F did nothing; Ctrl+A selected the whole window; Enter did nothing with the reading pane hidden | Missing | Fixed |
| 16 | P2 | Icons | A bell meant "Read aloud", an envelope meant "Immersive reader" | Wrong picture after the icon change | Fixed |
| 17 | P2 | Settings | Users table out of line; colour names uneven; rows squeezed on a phone | Markup and width rules | Fixed |
| 18 | P2 | Search | No button to clear | Missing | Added |
| 19 | P2 | Shortcuts window | Large holes between groups | Grid rows | Fixed |
| 20 | P2 | Menus | A long menu could touch the window edge | Measured while it was still growing | Fixed |
| 21 | P2 | Screen readers | Buttons inside buttons, wrong roles in menus, search and charts | Markup | Fixed |
| 22 | P3 | List, dark | Preview text of the selected mail has contrast 4.25 (4.5 is the aim) | List colours | **Left**: the list design is not to be changed |
| 23 | P3 | People boxes | Moving a person between To, Cc and Bcc is by dragging only; no menu item or key | | Left: remove and type again works |
| 24 | P3 | Menus | A screen-reader rule asks menus to sit inside a page region | They are drawn above the page | Left: no effect for people |
| 25 | P3 | A few places | 4 screens have a control the 24 px target rule flags (tablet list-style arrow, two under the open format menu, folder and account rows) | | Left: the full row or a neighbouring button does the same |

## Already good (checked, left alone)
Draft saving, undo send, checks before sending, pop-out window, @mentions, dragging people, wrong-address marks, "outside Pivot" notes, search suggestions, folder drag and drop, snooze, pin, categories, templates, signatures, density, themes. No script errors, no sideways scrolling and no button without a name on any of the 59 screens, before or after.

---

# Visual design audit (same day, second round)

Every screen was measured as drawn (`audit/tools/styles.cjs`, 59 screens, message list measured apart).

| Different values in use | Before | After |
|---|---|---|
| Letter sizes | 20 | 9 |
| Letter weights | 6 | 3 |
| Icon sizes | 13 | 6 (4 for icons, 2 for pictures) |
| Icon line thickness | 11 | 1 (plus 1 hand-drawn icon at 1.33 and solid pictures) |
| Control heights | 23 | 20 (phone sizes included) |
| Box corners | 12 | 7 |
| Shadows | 22 | 13 (focus rings and colour dots included) |
| Decorative gradients | 6 | 1 (the logo tile) |

| P | Where | Finding | State |
|---|---|---|---|
| P1 | Sign-in, desktop sign-in and "no internet" windows | A different product: blue glows, floating logo, gradients | Fixed: the app's own quiet card |
| P1 | Sidebar | Title, New mail, folders and mailboxes each started at another place | Fixed: one edge |
| P1 | Reading | Subject, count, mails and buttons on four different edges | Fixed: one edge, left and right |
| P1 | Everywhere | About 4 in 10 controls changed colour with no transition, the rest in five timings | Fixed |
| P2 | New message | A box around every line | Fixed: fine lines, clear line on the active one |
| P2 | Settings | A box inside a box; the chosen tab moved sideways; very large switches | Fixed |
| P2 | Windows | Buttons on the left | Fixed: right, main one last |
| P2 | Lists that drop down | The browser's own heavy arrow | Fixed |
| P2 | One mail open | A box around the only mail | Fixed |
| P2 | Attachments, sign-in buttons | Jumped under the mouse | Fixed |
| P3 | Style sheet | 147 rules for screens that no longer exist | Removed |
| P3 | Small tablet, 1024 px, everything open | The reading pane is narrow (272 px) | Left: hide the folders or drag the divider; rarer buttons move to the menu |
| - | Message list | The brief asks for changes; the standing rule says to keep it | **Kept as it is**, his decision (Minhaj, 22 December 2026: "dont change the inbox mail section") |
