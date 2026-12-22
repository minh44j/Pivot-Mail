import type { CSSProperties } from 'react'

/** Every mailbox has its own colour (its round button in the rail, its dot in the folder pane), by its place in the list. */
const COLOURS = 8

export const accountColour = (i: number): string => `var(--acc-${(i % COLOURS) + 1})`
export const accountStyle = (i: number): CSSProperties => ({ ['--ac' as string]: accountColour(i) })
