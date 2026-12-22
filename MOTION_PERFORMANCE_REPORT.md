# Motion: measured

`audit/tools/motion.cjs`, Chromium, sample mailbox. Smoothness was measured on a computer slowed down 4 times.

| While this moves | Middle frame | Longest frame before | Longest frame now |
|---|---|---|---|
| Fold and open a mail | 17 ms | 33 ms | 50 ms |
| Change mail | 17 ms | 150 ms | 100 ms |
| Open the writing window | 17 ms | 250 ms | 217 ms |
| Make the writing window small | 17 ms | 33 ms | 67 ms |
| Fold a mailbox in the sidebar | 17 ms | 33 ms | 33 ms |
| Hide the sidebar | 17 ms | 67 ms | 83 to 133 ms |
| Right-click menu | 17 ms | 83 ms | 83 to 117 ms |
| Settings | 17 ms | 67 ms | 67 to 133 ms |

17 ms is 60 pictures a second. The longest frame is the single one in which the app builds the new content, before the movement starts; it varies from run to run, so small differences mean nothing.

| Check | Result |
|---|---|
| Empty picture moving, computer at rest | 0.13% of one processor, no page layout in 4 seconds |
| Window in the background | The pictures stand still |
| Typing, middle value, short / long mail | 19 ms / 21 ms (17 / 21 before) |
| Movement started by typing | None |
| Motion checks | 19 of 19 |
| Everyday actions | 47 of 47 |
| Six screen widths | 36 views, 0 problems |
| Message list compared with before | No difference |
| Reduce motion | Nothing moves, everything works |

## Not measured
Real Gmail, a mailbox with many thousands of mails (the list draws only what is on screen, and that was not changed), the installed Windows and Mac apps, a real phone, battery.
