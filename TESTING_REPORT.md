# Testing report: interface audit, 22 December 2026

All in Chromium with the sample mailbox.

| Check | Before | After |
|---|---|---|
| Typing, short reply (computer slowed 4 times), middle value | 48 ms | 17 ms |
| Typing, long reply with 2 pictures, middle value | 463 ms | 21 ms |
| Same, worst key | 911 ms | 44 ms |
| Things people do (`interactions.cjs`) | not measured | 47 of 47 pass |
| Icon buttons without a tooltip, counted over 59 screens | 2,945 | 0 |
| Accessibility: critical findings | 7 | 0 |
| Accessibility: serious findings | 34 | 5 (listed in `UIUX_AUDIT.md`, 22 and 25) |
| Script errors, sideways scrolling | 0 | 0 |
| Message list: computed styles of about 500 elements, light, dark, desktop, phone | | no difference |
| Memory after opening and closing 54 mails | not measured | listeners and elements do not grow |
| Server tests (`npm run test:api`) | pass | pass |
| Type check (web, desktop), build | pass | pass |
| Lint | warnings only | warnings only |

Accessibility figures count rule failures per screen, found by axe.

## Not tested
- **A real Gmail mailbox** and real sending. That code was not changed.
- **The spelling menu itself.** It belongs to Windows, macOS or the browser and cannot be opened by an automated test. Tested: nothing blocks it, and spell checking is on in the message and the Subject. The installed app downloads its dictionary on first use, which could not be tried here.
- The installed desktop app, Safari, Firefox and a real phone. Only its code was type-checked, and the sizes were imitated.
- A real screen reader.

## Run again
```bash
cd web && npx vite build && npx vite preview --port 4599
```
```bash
NODE_PATH=$(npm root -g) node audit/tools/interactions.cjs http://localhost:4599/
```
```bash
NODE_PATH=$(npm root -g) node audit/tools/crawl.cjs http://localhost:4599/ /tmp/shots path/to/axe.min.js
```
```bash
NODE_PATH=$(npm root -g) node audit/tools/typing.cjs http://localhost:4599/
```

## Visual design round

| Check | Result |
|---|---|
| Six widths (1920, 1440, 1366, 1024, 768, 390) x 6 screens: cut off, over the edge, two rows, cut words (`widths.cjs`) | 36 views, 0 problems |
| Hover, 17 kinds of control, light and dark | all react, none moves |
| Things people do (`interactions.cjs`) | 47 of 47 |
| Message list: computed styles, light, dark, desktop, phone | no difference |
| Accessibility: critical / serious | 0 / 7 (1 list contrast, 6 small-target reports, most under an open menu) |
| Typing, middle value, short / long mail | 17 ms / 21 ms |
| Server tests, type checks, build | pass |

The desktop app's windows were checked as pages in a browser, not inside the installed app.
