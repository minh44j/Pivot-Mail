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
          <stop offset="0.12" stopColor="#4f8dff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#8fc0ff" />
          <stop offset="0.74" stopColor="#a58bff" />
          <stop offset="1" stopColor="#7a4dff" stopOpacity="0.1" />
        </linearGradient>
        <radialGradient id={`${id}glow`} cx="0.72" cy="0.42" r="0.55">
          <stop offset="0" stopColor="#4b63ff" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#3b2fb8" stopOpacity="0.22" />
          <stop offset="1" stopColor="#1b1750" stopOpacity="0" />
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
