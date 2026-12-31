/**
 * Keyboard shortcuts, modelled on Outlook. This list drives the help dialog;
 * the key handling itself lives in App.tsx (list), Composer.tsx (writing) and Toolbar.tsx (search).
 *
 * Browser limits (web version): Ctrl+N, Ctrl+T and Ctrl+W are reserved by the browser and cannot be
 * overridden, so New message also answers to N and Ctrl+Shift+M. The desktop wrapper removes this limit.
 */

export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
export const MOD = isMac ? '⌘' : 'Ctrl'
/** A key with the command key, written the way this computer does: "⌘V" on a Mac, "Ctrl+V" elsewhere. */
export const combo = (key: string) => (isMac ? `⌘${key}` : `Ctrl+${key}`)

export interface ShortcutItem {
  /** Alternatives, e.g. ['Ctrl+F', 'Ctrl+E']. "Ctrl" shows as ⌘ on Mac (⌘ or Control both work). */
  keys: string[]
  desc: string
}

export interface ShortcutGroup {
  group: string
  items: ShortcutItem[]
}

export const SHORTCUTS: ShortcutGroup[] = [
  {
    group: 'Search and go to',
    items: [
      { keys: ['Ctrl+K', 'Ctrl+F', 'F3', '/'], desc: 'Search mail' },
      { keys: ['Esc'], desc: 'Clear search, then return to the list' },
      { keys: ['F4'], desc: 'Find in the open mail (Ctrl+F too, while reading it)' },
      { keys: ['↓', '↑', 'Enter'], desc: 'In the search box: pick a suggestion (↓ goes to the results when there are none)' },
      { keys: ['Ctrl++', 'Ctrl+-', 'Ctrl+0'], desc: 'Whole screen larger, smaller, back to 100%' },
      { keys: ['Ctrl+Y', 'Ctrl+G'], desc: 'Go to folder' },
      { keys: ['Ctrl+Shift+I'], desc: 'Go to Inbox' },
      { keys: ['F9'], desc: 'Send / receive (sync now)' },
      { keys: ['Ctrl+,'], desc: 'Settings' },
      { keys: ['Ctrl+/', 'F1', '?'], desc: 'Show keyboard shortcuts' },
    ],
  },
  {
    group: 'Message list',
    items: [
      { keys: ['↓', 'J'], desc: 'Next message' },
      { keys: ['↑', 'K'], desc: 'Previous message' },
      { keys: ['Home', 'End'], desc: 'First or last message' },
      { keys: ['Page Up', 'Page Down'], desc: 'Up or down 10 messages' },
      { keys: ['Enter'], desc: 'Move to the reading pane (arrow keys then scroll it); with no reading pane, open the mail' },
      { keys: ['Ctrl+Click', 'Shift+Click'], desc: 'Select several conversations (or use the checkboxes)' },
      { keys: ['Shift+↓', 'Shift+↑'], desc: 'Extend the selection' },
      { keys: ['Ctrl+A'], desc: 'Select all conversations in the list' },
      { keys: ['Delete', 'Ctrl+D'], desc: 'Delete' },
      { keys: ['Backspace', 'E'], desc: 'Archive' },
      { keys: ['Ctrl+C'], desc: 'Copy the selected email (paste it into a message with Ctrl+V)' },
      { keys: ['Ctrl+Z'], desc: 'Undo the last action' },
      { keys: ['Menu key', 'Shift+F10'], desc: 'Open the message menu (same as right-click)' },
      { keys: ['Ctrl+Shift+V'], desc: 'Move to folder' },
    ],
  },
  {
    group: 'Mark and organise',
    items: [
      { keys: ['Ctrl+Q'], desc: 'Mark as read' },
      { keys: ['Ctrl+U'], desc: 'Mark as unread' },
      { keys: ['Insert'], desc: 'Flag for follow up, or remove' },
      { keys: ['Ctrl+Alt+1…9'], desc: 'Give the mail one of your colours, in the order of your list' },
      { keys: ['Ctrl+Alt+0'], desc: 'Take the colour off' },
    ],
  },
  {
    group: 'Respond and create',
    items: [
      { keys: ['N', 'Ctrl+N', 'Ctrl+Shift+M'], desc: 'New message' },
      { keys: ['R', 'Ctrl+R'], desc: 'Reply' },
      { keys: ['A', 'Ctrl+Shift+R'], desc: 'Reply all' },
      { keys: ['F', 'Ctrl+J'], desc: 'Forward' },
      { keys: ['Ctrl+P'], desc: 'Print, or Save as PDF' },
      { keys: ['Double-click'], desc: 'Open the message in its own window (drafts open for editing)' },
    ],
  },
  {
    group: 'Writing a message',
    items: [
      { keys: ['Ctrl+Enter', 'Alt+S'], desc: 'Send' },
      { keys: ['Ctrl+S'], desc: 'Save draft' },
      { keys: ['Esc'], desc: 'Close (the draft is kept)' },
      { keys: ['Ctrl+B', 'Ctrl+I', 'Ctrl+U'], desc: 'Bold, italic, underline' },
      { keys: ['Ctrl+K'], desc: 'Insert link' },
      { keys: ['Ctrl+Shift+L'], desc: 'Bulleted list' },
      { keys: ['Ctrl+Z', 'Ctrl+Y'], desc: 'Undo, redo while typing' },
      { keys: ['←', 'Delete', 'Enter'], desc: 'In To, Cc and Bcc: pick a person, take them off, correct them' },
    ],
  },
]

/** Human-readable key label for this platform. */
/**
 * Mac keys that belong to the system with ⌘: Quit, Hide, Minimise, Close window. On a Mac, Pivot Mail answers to them only with
 * the Control key (Control+Q = Mark as read, as in Outlook for Mac), so ⌘Q still quits.
 */
export const MAC_SYSTEM_KEYS = ['q', 'h', 'm', 'w']

export function fmtKey(k: string): string {
  if (!isMac) return k
  const sys = /^Ctrl\+([A-Za-z])$/.exec(k)
  if (sys && MAC_SYSTEM_KEYS.includes((sys[1] as string).toLowerCase())) return `⌃${(sys[1] as string).toUpperCase()}`
  return k.replace('Ctrl', '⌘').replace('Alt', '⌥').replace('Shift', '⇧').replace('Backspace', '⌫').replace('Delete', '⌦').replace('Enter', '↩')
}
