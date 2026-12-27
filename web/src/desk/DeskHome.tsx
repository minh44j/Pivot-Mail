import { greeting } from './greeting'

export interface HomeCount {
  label: string
  note: string
  n: number
  onOpen: () => void
}

/** The reading area on a computer while no mail is open: the app's picture, a greeting, and what is waiting. */
export function DeskHome({ name, counts }: { name: string; counts: HomeCount[] }) {
  const first = name.trim().split(/\s+/)[0] ?? ''
  return (
    <div className="scene desk-home" data-kind="reader" role="status">
      <div className="dh-main">
        <svg className="dh-lines" viewBox="0 0 640 620" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="dh-line" x1="0" x2="1">
              <stop offset="0" style={{ stopColor: 'var(--home-line)', stopOpacity: 0 }} />
              <stop offset="0.5" style={{ stopColor: 'var(--home-line)', stopOpacity: 0.55 }} />
              <stop offset="1" style={{ stopColor: 'var(--home-line)', stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <g fill="none" stroke="url(#dh-line)" strokeWidth="1.4">
            <path d="M-20 470 C140 250 420 160 660 230" />
            <path d="M-20 530 C170 330 430 250 660 310" opacity="0.6" />
            <path d="M-20 590 C200 410 440 340 660 390" opacity="0.35" />
          </g>
        </svg>
        <i className="dh-logo" aria-hidden="true" />
        <h2>{first ? `${greeting()}, ${first}` : greeting()}</h2>
        <p>Pick a mail, or press ↓ to start at the top.</p>
      </div>
      <div className="dh-counts">
        {counts.map((c) => (
          <button key={c.label} type="button" onClick={c.onOpen}>
            <b>{c.n}</b>
            <strong>{c.label}</strong>
            <small>{c.note}</small>
          </button>
        ))}
      </div>
    </div>
  )
}
