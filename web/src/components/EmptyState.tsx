export type EmptyKind = 'reader' | 'folder' | 'zero' | 'search' | 'filter' | 'searching'

/** Short second line under the sentence, by kind. Empty = none. */
const HINT: Record<EmptyKind, string> = { reader: '', folder: '', zero: 'All caught up.', search: 'Try other words.', searching: 'Older mail takes a moment.', filter: 'Clear a filter.' }

/**
 * The silver Pivot envelope with a small badge for what is missing, used wherever a pane has nothing to show (the reader, an empty
 * folder, inbox zero, no search results, no match for the filters). Drawn in SVG so it follows the light and dark themes and needs no
 * file. The motion is a gentle rise on arrival, off with "reduce motion".
 */
export function EmptyState({ kind, text }: { kind: EmptyKind; text: string }) {
  return (
    <div className={`empty empty-card empty-${kind}`} role={kind === 'searching' ? 'status' : undefined}>
      <svg className="empty-art" viewBox="0 0 96 80" width="96" height="80" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`env-${kind}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--env-1)" />
            <stop offset="1" stopColor="var(--env-2)" />
          </linearGradient>
        </defs>
        <ellipse cx="48" cy="74" rx="30" ry="4" fill="var(--env-shadow)" />
        <rect x="10" y="14" width="76" height="52" rx="9" fill={`url(#env-${kind})`} stroke="var(--env-edge)" strokeWidth="1.5" />
        <path d="M13 21 48 46 83 21" fill="none" stroke="var(--env-edge)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        {kind === 'reader' && <path d="M26 56h26M26 50h44" stroke="var(--env-edge)" strokeWidth="1.5" strokeLinecap="round" opacity=".7" />}
        <g className="empty-badge">
          {kind !== 'reader' && kind !== 'folder' && (
            <>
              <circle cx="78" cy="58" r="13" fill="var(--env-badge)" />
              {kind === 'zero' && <path d="m72 58 4.5 4.5L84 54" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />}
              {(kind === 'search' || kind === 'searching') && (
                <>
                  <circle cx="76.5" cy="56.5" r="4.6" fill="none" stroke="#fff" strokeWidth="2.2" />
                  <path d="m80 60 4 4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
                </>
              )}
              {kind === 'filter' && <path d="M71 53h14l-5.5 6.5v6l-3-1.8v-4.2z" fill="#fff" />}
            </>
          )}
        </g>
      </svg>
      <span className="empty-text">{text}</span>
      {HINT[kind] && <span className="empty-hint">{HINT[kind]}</span>}
    </div>
  )
}
