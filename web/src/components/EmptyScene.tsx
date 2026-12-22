import type { ReactNode } from 'react'

export type SceneKind =
  | 'reader' | 'inbox' | 'sent' | 'drafts' | 'archive' | 'deleted' | 'junk' | 'folder' | 'snoozed' | 'scheduled'
  | 'search' | 'searching' | 'filter' | 'flagged' | 'attachments' | 'loading' | 'offline' | 'reconnect' | 'error'

/** One sheet of the picture. `move`: float (up and down), drift (a slow lean), breathe (softer and clearer), or still. */
type Layer = { move?: 'float' | 'drift' | 'breathe'; art: ReactNode }
type Scene = { title: string; text: string; layers: Layer[] }

const INK = { stroke: 'var(--sc-edge)', strokeWidth: 1.1, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const LINE = { ...INK, fill: 'none' } as const

/** A sheet of paper with a few lines of writing. */
const Sheet = ({ x, y, w = 64, h = 78, lines = 3, turn = 0 }: { x: number; y: number; w?: number; h?: number; lines?: number; turn?: number }) => (
  <g transform={`rotate(${turn} ${x + w / 2} ${y + h / 2})`}>
    <rect x={x} y={y} width={w} height={h} rx="7" fill="var(--sc-paper)" {...INK} />
    {Array.from({ length: lines }, (_, i) => (
      <path key={i} d={`M${x + 12} ${y + 18 + i * 12}h${i === lines - 1 ? w * 0.36 : w - 24}`} stroke="var(--sc-line)" strokeWidth="2.4" strokeLinecap="round" />
    ))}
  </g>
)
const Envelope = ({ x = 56, y = 46, w = 88, h = 62 }: { x?: number; y?: number; w?: number; h?: number }) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx="9" fill="var(--sc-paper)" {...INK} />
    <path d={`M${x + 4} ${y + 8} ${x + w / 2} ${y + h * 0.58} ${x + w - 4} ${y + 8}`} {...LINE} />
  </>
)
/** The one spot of colour in a picture: a round mark. */
const Mark = ({ x, y, children, tone = 'var(--accent)' }: { x: number; y: number; children: ReactNode; tone?: string }) => (
  <>
    <circle cx={x} cy={y} r="13" fill={tone} stroke="var(--content)" strokeWidth="3" />
    <g transform={`translate(${x} ${y})`} fill="none" stroke="var(--sc-on)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </g>
  </>
)
const LENS = (
  <>
    <circle cx="112" cy="74" r="21" fill="var(--sc-glass)" stroke="var(--accent)" strokeWidth="2.6" />
    <path d="m127.500 89.500 15 15" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
  </>
)
const CLOCK = <path d="M0-6v6l4 3" />

const SCENES: Record<SceneKind, Scene> = {
  reader: {
    title: 'Select a message to read',
    text: 'Pick one from the list, or press ↓ to start at the top.',
    layers: [{ move: 'drift', art: <Sheet x={74} y={26} w={56} h={62} turn={6} /> }, { move: 'float', art: <Envelope y={58} h={58} /> }],
  },
  inbox: {
    title: 'All caught up.',
    text: 'Your inbox is clear. New messages will appear here when they arrive.',
    layers: [
      { art: <path d="M56 62 96 33a7 7 0 0 1 8 0l40 29v46a9 9 0 0 1-9 9H65a9 9 0 0 1-9-9z" fill="var(--sc-shade)" {...INK} /> },
      { move: 'float', art: <><Sheet x={68} y={36} w={64} h={60} lines={0} /><circle cx="100" cy="60" r="12" fill="var(--accent)" /><path d="m94.500 60.500 4 4 7.500-8.500" fill="none" stroke="var(--sc-on)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></> },
      { art: <path d="M56 64v44a9 9 0 0 0 9 9h70a9 9 0 0 0 9-9V64l-40 27a7 7 0 0 1-8 0z" fill="var(--sc-paper)" {...INK} /> },
    ],
  },
  sent: {
    title: 'No messages sent yet.',
    text: 'Mail you send will be kept here.',
    layers: [
      { move: 'breathe', art: <path d="M44 112c16 5 30-2 36-14" stroke="var(--accent)" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 8" fill="none" /> },
      { move: 'float', art: <><path d="M150 36 60 72l31 12z" fill="var(--sc-paper)" {...INK} /><path d="M150 36 91 84l7 27z" fill="var(--sc-shade)" {...INK} /><path d="m98 111 14-19 21 9 17-65-38 56" fill="var(--sc-paper)" {...INK} /></> },
    ],
  },
  drafts: {
    title: 'Your drafts will appear here.',
    text: 'A message you close before sending is kept for later.',
    layers: [
      { art: <Sheet x={64} y={34} w={68} h={82} lines={4} turn={-3} /> },
      { move: 'drift', art: <g transform="rotate(40 128 84)"><path d="M122 46h12v52l-6 13-6-13z" fill="var(--accent)" stroke="var(--content)" strokeWidth="2.4" strokeLinejoin="round" /><path d="M122 56h12" stroke="var(--content)" strokeWidth="2" /></g> },
    ],
  },
  archive: {
    title: 'No archived conversations.',
    text: 'Archive a conversation to clear it from the inbox without deleting it.',
    layers: [
      { move: 'float', art: <Sheet x={74} y={26} w={52} h={56} lines={2} /> },
      { art: <><path d="M58 70h84v38a8 8 0 0 1-8 8H66a8 8 0 0 1-8-8z" fill="var(--sc-paper)" {...INK} /><rect x="52" y="60" width="96" height="18" rx="6" fill="var(--sc-shade)" {...INK} /><path d="M90 92h20" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" /></> },
    ],
  },
  deleted: {
    title: 'Your deleted messages will appear here.',
    text: 'They can be put back from here.',
    layers: [
      { move: 'float', art: <Sheet x={82} y={24} w={40} h={46} lines={2} turn={9} /> },
      { art: <><path d="M68 66h64l-5 44a8 8 0 0 1-8 7H81a8 8 0 0 1-8-7z" fill="var(--sc-paper)" {...INK} /><rect x="60" y="58" width="80" height="12" rx="6" fill="var(--sc-shade)" {...INK} /><path d="M89 82v22M100 82v22M111 82v22" stroke="var(--sc-line)" strokeWidth="2.4" strokeLinecap="round" /></> },
    ],
  },
  junk: {
    title: 'No junk mail.',
    text: 'Suspicious messages are held here, with their pictures off.',
    layers: [
      { move: 'drift', art: <Envelope x={48} y={40} w={74} h={52} /> },
      { move: 'float', art: <><path d="m116 56 25 9v18c0 16-10 27-25 33-15-6-25-17-25-33V65z" fill="var(--sc-paper)" {...INK} /><path d="m106 86 7 7 13-15" fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></> },
    ],
  },
  folder: {
    title: 'This folder is empty.',
    text: 'Drag a message here, or use Move to folder.',
    layers: [
      { art: <path d="M52 48a8 8 0 0 1 8-8h24l9 10h47a8 8 0 0 1 8 8v50a8 8 0 0 1-8 8H60a8 8 0 0 1-8-8z" fill="var(--sc-shade)" {...INK} /> },
      { move: 'float', art: <Sheet x={74} y={40} w={52} h={54} lines={2} turn={-3} /> },
      { art: <path d="M46 72a7 7 0 0 1 7-8h94a7 7 0 0 1 7 8l-5 37a8 8 0 0 1-8 7H59a8 8 0 0 1-8-7z" fill="var(--sc-paper)" {...INK} /> },
    ],
  },
  snoozed: {
    title: 'Nothing is snoozed.',
    text: 'Snooze a message and it comes back at the time you choose.',
    layers: [{ move: 'float', art: <Envelope /> }, { move: 'drift', art: <path d="M142 26a20 20 0 1 0 19 28 17 17 0 0 1-19-28z" fill="var(--accent)" stroke="var(--content)" strokeWidth="3" strokeLinejoin="round" /> }],
  },
  scheduled: {
    title: 'Nothing is waiting to be sent.',
    text: 'Use Send later and the message waits here until its time.',
    layers: [{ move: 'float', art: <Envelope /> }, { art: <Mark x={142} y={106}>{CLOCK}</Mark> }],
  },
  search: {
    title: 'No matching messages found.',
    text: 'Try fewer words, a name or a reference number.',
    layers: [{ art: <><Sheet x={56} y={30} w={58} h={74} lines={3} turn={-5} /></> }, { move: 'drift', art: LENS }],
  },
  searching: {
    title: 'Searching all your mail…',
    text: 'Older mail takes a moment.',
    layers: [{ art: <Sheet x={56} y={30} w={58} h={74} lines={4} turn={-5} /> }, { move: 'drift', art: LENS }],
  },
  filter: {
    title: 'No messages match these filters.',
    text: 'Switch one off above the list to see more.',
    layers: [
      { move: 'breathe', art: <><rect x="50" y="34" width="46" height="26" rx="7" {...LINE} strokeDasharray="5 5" /><rect x="104" y="34" width="46" height="26" rx="7" {...LINE} strokeDasharray="5 5" /></> },
      { move: 'float', art: <path d="M68 66h64l-24 28v20l-16-8V94z" fill="var(--sc-paper)" stroke="var(--accent)" strokeWidth="2.2" strokeLinejoin="round" /> },
    ],
  },
  flagged: {
    title: 'No flagged messages yet.',
    text: 'Flag a message to find it here when you need it.',
    layers: [{ art: <Sheet x={58} y={36} w={62} h={78} lines={4} turn={-4} /> }, { move: 'drift', art: <><path d="M118 40v72" stroke="var(--sc-edge)" strokeWidth="2.6" strokeLinecap="round" /><path d="M119 42c12-7 20 6 34-1v28c-14 7-22-6-34 1z" fill="var(--accent)" stroke="var(--content)" strokeWidth="2" strokeLinejoin="round" /></> }],
  },
  attachments: {
    title: 'No messages with attachments.',
    text: 'Messages with files appear here.',
    layers: [{ art: <Sheet x={62} y={32} w={66} h={84} lines={4} /> }, { move: 'drift', art: <path d="M136 62v34a15 15 0 0 1-30 0V58a10 10 0 0 1 20 0v36a5 5 0 0 1-10 0V62" fill="none" stroke="var(--accent)" strokeWidth="2.8" strokeLinecap="round" /> }],
  },
  loading: {
    title: 'Getting your mail…',
    text: '',
    layers: [{ art: <Envelope /> }, { move: 'breathe', art: <path d="M76 96h22M76 88h40" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" /> }],
  },
  offline: {
    title: 'No internet connection.',
    text: 'New mail comes in by itself when you are back online.',
    layers: [
      { move: 'float', art: <path d="M76 100a22 22 0 0 1-2-44 30 30 0 0 1 57-5 25 25 0 0 1-3 49z" fill="var(--sc-paper)" {...INK} /> },
      { art: <Mark x={134} y={104} tone="var(--ink-orange)"><path d="m-4-4 8 8m0-8-8 8" /></Mark> },
    ],
  },
  reconnect: {
    title: 'This mailbox needs to be connected again.',
    text: 'Open the ⋯ menu beside its name and choose Reconnect.',
    layers: [{ art: <Envelope /> }, { move: 'breathe', art: <Mark x={142} y={106} tone="var(--ink-orange)"><path d="M5-2A6 6 0 1 0 5 3M5-7v5H0" /></Mark> }],
  },
  error: {
    title: 'Your mail could not be loaded.',
    text: 'Try again in a moment.',
    layers: [{ art: <Envelope /> }, { art: <Mark x={142} y={106} tone="var(--ink-red)"><path d="M0-6v7M0 5.500v.1" /></Mark> }],
  },
}

/**
 * What stands in the reading area when nothing is open: a small picture with its own meaning for every situation, and one or two
 * plain sentences. Each moving part is its own picture on its own layer, so the computer only shifts it (no redrawing): it costs
 * almost nothing. It rests while the window is in the background, and stands still with "reduce motion".
 */
export function EmptyScene({ kind, note, onRetry }: { kind: SceneKind; note?: string; onRetry?: () => void }) {
  const s = SCENES[kind]
  return (
    <div key={kind} className="scene" data-kind={kind} role={kind === 'error' ? 'alert' : 'status'}>
      <div className="scene-art" aria-hidden="true">
        <span className="scene-shadow" />
        {s.layers.map((l, i) => (
          <svg key={i} className={l.move ? `sc-${l.move}` : undefined} viewBox="0 0 200 150" focusable="false">
            {l.art}
          </svg>
        ))}
      </div>
      <h2>{s.title}</h2>
      {(note ?? s.text) && <p>{note ?? s.text}</p>}
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}
