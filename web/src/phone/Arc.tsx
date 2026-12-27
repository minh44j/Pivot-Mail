import { useId } from 'react'

/** The light behind the top of the screen: one thin arc and its glow. Still; only while mail is being fetched a light
    runs along it. */
export function Arc({ live }: { live?: boolean }) {
  const id = useId() // several screens draw it: each needs its own colours, or a hidden one takes them away
  return (
    <>
    <svg className="ph-arc" viewBox="0 0 400 190" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}line`} x1="0" x2="1">
          <stop offset="0.12" style={{ stopColor: 'var(--arc-1)', stopOpacity: 0 }} />
          <stop offset="0.5" style={{ stopColor: 'var(--arc-2)' }} />
          <stop offset="0.74" style={{ stopColor: 'var(--arc-3)' }} />
          <stop offset="1" style={{ stopColor: 'var(--arc-4)', stopOpacity: 0.1 }} />
        </linearGradient>
        <radialGradient id={`${id}glow`} cx="0.72" cy="0.42" r="0.55">
          <stop offset="0" style={{ stopColor: 'var(--glow-1)', stopOpacity: 'calc(var(--glow) * 0.89)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--glow-2)', stopOpacity: 0.22 }} />
          <stop offset="1" style={{ stopColor: 'var(--glow-3)', stopOpacity: 0 }} />
        </radialGradient>
        <filter id={`${id}blur`} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>
      <rect width="400" height="190" fill={`url(#${id}glow)`} />
      <g fill="none" stroke={`url(#${id}line)`}>
        <path d="M40 215 C150 105 270 28 430 62" strokeWidth="9" opacity="0.6" filter={`url(#${id}blur)`} />
        <path d="M40 215 C150 105 270 28 430 62" strokeWidth="1.4" />
      </g>
    </svg>
      {live !== undefined && (
        // On its own: only this thin line is drawn anew while it runs, never the glow under it.
        <svg className="ph-arc" viewBox="0 0 400 190" preserveAspectRatio="xMaxYMin slice" aria-hidden="true" data-live={live || undefined}>
          <path className="ph-arc-run" d="M40 215 C150 105 270 28 430 62" pathLength={100} />
        </svg>
      )}
    </>
  )
}
