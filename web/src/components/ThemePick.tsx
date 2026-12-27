import { Icon } from './Icon'
import { LOOKS } from '../themes'
import type { Look, Shade } from '../themes'

const BOXES = ['#2b7ca8', '#bb5025', '#9558cc']

/** The themes as small pictures of the app; a press changes the whole app at once. */
export function ThemePick({ look, shades, onLook }: { look: Look; shades: Record<Look, Shade>; onLook: (l: Look) => void }) {
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const n = (LOOKS.findIndex((l) => l.id === look) + step + LOOKS.length) % LOOKS.length
    onLook(LOOKS[n].id)
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[n]?.focus()
  }
  return (
    <div className="themes" role="radiogroup" aria-label="Theme" onKeyDown={move}>
      {LOOKS.map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={l.id === look} tabIndex={l.id === look ? 0 : -1} className="theme-tile" onClick={() => onLook(l.id)}>
          <span className="theme-pic" data-look={l.id} data-dark={shades[l.id] === 'dark' || undefined} aria-hidden="true">
            <svg viewBox="0 0 230 104" preserveAspectRatio="xMinYMin slice">
              <defs>
                <radialGradient id={`tp-${l.id}`} cx="0.36" cy="0.05" r="0.62">
                  <stop offset="0" style={{ stopColor: 'var(--glow-1)', stopOpacity: 'var(--glow)' }} />
                  <stop offset="1" style={{ stopColor: 'var(--glow-2)', stopOpacity: 0 }} />
                </radialGradient>
              </defs>
              <rect width="230" height="104" fill={`url(#tp-${l.id})`} />
              <path d="M-8 88 C26 36 74 9 140 12" fill="none" style={{ stroke: 'var(--arc-2)' }} strokeWidth="1.3" />
            </svg>
            <span className="tpc-strip">
              <i style={{ background: 'var(--night-btn)' }} />
              {BOXES.map((c) => <i key={c} style={{ background: c }} />)}
            </span>
            <span className="tpc-card"><i /><i style={{ width: '80%' }} /><i style={{ width: '60%' }} /><i style={{ width: '70%' }} /></span>
            <span className="tpc-sheet"><i style={{ width: '46%' }} /><span><i /><i /></span><span><i /><i /></span><span><i /><i /></span></span>
          </span>
          <span className="theme-name">
            <span>
              <strong>{l.name}</strong>
              <small>{l.note}</small>
            </span>
            <span className="theme-tick"><Icon name="check" size={13} /></span>
          </span>
        </button>
      ))}
    </div>
  )
}
